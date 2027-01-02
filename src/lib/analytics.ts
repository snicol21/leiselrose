import { parseStudioInstant, STUDIO_TZ, studioMonthKey } from '@/lib/studio-time'

export { studioMonthKey, studioMonthRange } from '@/lib/studio-time'

export type AnalyticsSet = {
  clientId: string
  completedAt: string
  priceCents: number
  tipCents?: number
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
}

export function totalReceivedCents(priceCents?: number | null, tipCents?: number | null): number {
  return Math.max(0, Math.round(priceCents || 0)) + Math.max(0, Math.round(tipCents || 0))
}

function monthKey(date: Date): string {
  return studioMonthKey(date) || ''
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
  }
}

export function formatMoney(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(safe / 100)
}

function formatCompactMoney(cents: number): string {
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

function parseDate(value: string | Date): Date | null {
  return parseStudioInstant(value)
}

export function formatDate(value: string | Date): string {
  const date = parseDate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function formatShortDate(value: string | Date): string {
  const date = parseDate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TZ,
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatDateTime(value: string | Date): string {
  const date = parseDate(value)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export type StudioEarningsSetInput = {
  id: number
  title: string
  completedAt: string
  priceCents: number
  tipCents?: number
  clientFirstName: string
}

type StudioEarningsSet = {
  id: number
  title: string
  completedAt: string
  clientFirstName: string
  chargedCents: number
  tipCents: number
  receivedCents: number
}

export type StudioEarningsMonth = {
  key: string
  label: string
  setCount: number
  chargedCents: number
  tipsCents: number
  receivedCents: number
  sets: StudioEarningsSet[]
}

export function formatStudioMonthLabel(monthKeyValue: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKeyValue)
  if (!match) return monthKeyValue
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatStudioVisitDay(value: string | Date): { day: string; weekday: string } {
  const date = parseStudioInstant(value)
  if (!date) return { day: '', weekday: '' }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TZ,
    day: 'numeric',
    weekday: 'short',
  }).formatToParts(date)
  return {
    day: parts.find((part) => part.type === 'day')?.value || '',
    weekday: parts.find((part) => part.type === 'weekday')?.value || '',
  }
}

function chargedCentsOf(priceCents?: number | null): number {
  return Math.max(0, priceCents || 0)
}

function tipCentsOf(tipCents?: number | null): number {
  return Math.max(0, tipCents || 0)
}

export const STUDIO_EARNINGS_MONTH_PAGE_SIZE = 12

export function studioEarningsMonthTotals(
  sets: Array<{ completedAt: string; priceCents?: number | null; tipCents?: number | null }>,
): Array<{ key: string; receivedCents: number }> {
  const totals = new Map<string, number>()
  for (const set of sets) {
    const key = studioMonthKey(set.completedAt)
    if (!key) continue
    totals.set(key, (totals.get(key) || 0) + totalReceivedCents(set.priceCents, set.tipCents))
  }
  return [...totals.entries()].map(([key, receivedCents]) => ({ key, receivedCents }))
}

export function studioEarningsMonthKeys(sets: Array<{ completedAt: string }>): string[] {
  const keys = new Set<string>()
  for (const set of sets) {
    const key = studioMonthKey(set.completedAt)
    if (key) keys.add(key)
  }
  return [...keys].sort((left, right) => right.localeCompare(left))
}

export function pageStudioEarningsMonthKeys(
  keys: string[],
  offset = 0,
  limit = STUDIO_EARNINGS_MONTH_PAGE_SIZE,
): { keys: string[]; nextOffset: number; hasMore: boolean } {
  const start = Math.max(0, Math.floor(offset) || 0)
  const size = Math.max(1, Math.floor(limit) || STUDIO_EARNINGS_MONTH_PAGE_SIZE)
  const page = keys.slice(start, start + size)
  const nextOffset = start + page.length
  return {
    keys: page,
    nextOffset,
    hasMore: nextOffset < keys.length,
  }
}

export function groupStudioEarningsByMonth(
  sets: StudioEarningsSetInput[],
  now: Date = new Date(),
): { currentMonthKey: string; months: StudioEarningsMonth[] } {
  const currentMonthKey = monthKey(now)
  const buckets = new Map<string, StudioEarningsSet[]>()

  for (const set of sets) {
    const key = studioMonthKey(set.completedAt)
    if (!key) continue
    const chargedCents = chargedCentsOf(set.priceCents)
    const tipCents = tipCentsOf(set.tipCents)
    const row: StudioEarningsSet = {
      id: set.id,
      title: set.title,
      completedAt: set.completedAt,
      clientFirstName: set.clientFirstName,
      chargedCents,
      tipCents,
      receivedCents: chargedCents + tipCents,
    }
    const list = buckets.get(key)
    if (list) list.push(row)
    else buckets.set(key, [row])
  }

  const months = [...buckets.entries()]
    .sort(([left], [right]) => right.localeCompare(left))
    .map(([key, monthSets]) => {
      const ordered = [...monthSets].sort((left, right) => {
        const delta = new Date(right.completedAt).getTime() - new Date(left.completedAt).getTime()
        return delta !== 0 ? delta : right.id - left.id
      })
      const chargedCents = ordered.reduce((sum, set) => sum + set.chargedCents, 0)
      const tipsCents = ordered.reduce((sum, set) => sum + set.tipCents, 0)
      return {
        key,
        label: formatStudioMonthLabel(key),
        setCount: ordered.length,
        chargedCents,
        tipsCents,
        receivedCents: chargedCents + tipsCents,
        sets: ordered,
      }
    })

  return { currentMonthKey, months }
}

export function formatStudioDateTime(value: string | Date): string {
  const date = parseDate(value)
  if (!date) return ''
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TZ,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
  return `${formatted} MT`
}
