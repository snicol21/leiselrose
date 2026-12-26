export type AnalyticsSet = {
  clientId: string
  completedAt: string
  priceCents: number
  tipCents?: number
  durationMinutes: number
  technique: string
}

export type DurationByTechnique = {
  technique: string
  averageMinutes: number
  setCount: number
}

export type StudioAnalytics = {
  chargedAllTimeCents: number
  tipsAllTimeCents: number
  revenueAllTimeCents: number
  chargedThisMonthCents: number
  tipsThisMonthCents: number
  revenueThisMonthCents: number
  totalSets: number
  activeClients: number
  repeatClients: number
  setsPerWeek: number
  setsPerMonth: number
  averageDurationByTechnique: DurationByTechnique[]
}

export function totalReceivedCents(priceCents?: number | null, tipCents?: number | null): number {
  return Math.max(0, Math.round(priceCents || 0)) + Math.max(0, Math.round(tipCents || 0))
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

export function computeStudioAnalytics(
  sets: AnalyticsSet[],
  now: Date = new Date(),
): StudioAnalytics {
  const totalSets = sets.length
  const chargedAllTimeCents = sets.reduce((sum, set) => sum + Math.max(0, set.priceCents || 0), 0)
  const tipsAllTimeCents = sets.reduce((sum, set) => sum + Math.max(0, set.tipCents || 0), 0)
  const revenueAllTimeCents = chargedAllTimeCents + tipsAllTimeCents
  const thisMonth = monthKey(now)
  const thisMonthSets = sets.filter((set) => monthKey(new Date(set.completedAt)) === thisMonth)
  const chargedThisMonthCents = thisMonthSets.reduce((sum, set) => sum + Math.max(0, set.priceCents || 0), 0)
  const tipsThisMonthCents = thisMonthSets.reduce((sum, set) => sum + Math.max(0, set.tipCents || 0), 0)
  const revenueThisMonthCents = chargedThisMonthCents + tipsThisMonthCents

  const counts = new Map<string, number>()
  for (const set of sets) {
    if (!set.clientId) continue
    counts.set(set.clientId, (counts.get(set.clientId) || 0) + 1)
  }
  const activeClients = counts.size
  const repeatClients = [...counts.values()].filter((count) => count >= 2).length

  let setsPerWeek = 0
  let setsPerMonth = 0
  if (totalSets > 0) {
    const times = sets.map((set) => new Date(set.completedAt).getTime()).filter((t) => !Number.isNaN(t))
    const min = Math.min(...times)
    const max = Math.max(...times, now.getTime())
    const spanMs = Math.max(max - min, 24 * 60 * 60 * 1000)
    const weeks = spanMs / (7 * 24 * 60 * 60 * 1000)
    const months = spanMs / (30.4375 * 24 * 60 * 60 * 1000)
    setsPerWeek = totalSets / Math.max(weeks, 1 / 7)
    setsPerMonth = totalSets / Math.max(months, 1 / 30)
  }

  const byTechnique = new Map<string, { total: number; count: number }>()
  for (const set of sets) {
    const key = set.technique || 'Unknown'
    const current = byTechnique.get(key) || { total: 0, count: 0 }
    current.total += set.durationMinutes || 0
    current.count += 1
    byTechnique.set(key, current)
  }

  const averageDurationByTechnique = [...byTechnique.entries()]
    .map(([technique, value]) => ({
      technique,
      averageMinutes: value.count ? Math.round((value.total / value.count) * 10) / 10 : 0,
      setCount: value.count,
    }))
    .sort((a, b) => a.technique.localeCompare(b.technique))

  return {
    chargedAllTimeCents,
    tipsAllTimeCents,
    revenueAllTimeCents,
    chargedThisMonthCents,
    tipsThisMonthCents,
    revenueThisMonthCents,
    totalSets,
    activeClients,
    repeatClients,
    setsPerWeek: Math.round(setsPerWeek * 100) / 100,
    setsPerMonth: Math.round(setsPerMonth * 100) / 100,
    averageDurationByTechnique,
  }
}

export function formatMoney(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(safe / 100)
}

export function formatCompactMoney(cents: number): string {
  const safe = Math.max(0, Math.round(cents || 0))
  if (safe % 100 === 0) return `$${safe / 100}`
  return formatMoney(safe)
}

export function formatDisplayMoney(cents?: number | null): string | null {
  const safe = Math.max(0, Math.round(cents || 0))
  if (!safe) return null
  return formatCompactMoney(safe)
}

export function formatStudioSetMoney(priceCents?: number | null, tipCents?: number | null): string | null {
  const charged = Math.max(0, Math.round(priceCents || 0))
  const tip = Math.max(0, Math.round(tipCents || 0))
  if (!charged && !tip) return null
  if (!tip) return formatCompactMoney(charged)
  if (!charged) return `${formatCompactMoney(tip)} tip`
  return `${formatCompactMoney(charged)} + ${formatCompactMoney(tip)} tip`
}

export function formatStudioSetListMoney(priceCents?: number | null, tipCents?: number | null): string | null {
  return formatStudioSetMoney(priceCents, tipCents)
}

export function formatDuration(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes || 0))
  const hours = Math.floor(safe / 60)
  const mins = safe % 60
  if (hours && mins) return `${hours} hr ${mins} min`
  if (hours) return `${hours} hr`
  return `${mins} min`
}

export function formatDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function formatShortDate(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatClockTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function formatStudioDateTime(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Denver',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
  return `${formatted} MT`
}
