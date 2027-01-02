import { formatDisplayMoney, type StudioEarningsMonth } from '@/lib/analytics'

export const EARNINGS_COUNT_MS = 600
const EARNINGS_CHART_MIN_MONTHS = 3
const EARNINGS_CHART_MAX_MONTHS = 12
export const EARNINGS_LAYOUT_STORAGE_KEY = 'lr-earnings-layout'

export type EarningsChartLayout = 'chip' | 'bars' | 'plain' | 'empty'

export type EarningsLayoutMemory = {
  layout: EarningsChartLayout
  barCount: number
}

function earningsEaseOut(progress: number): number {
  const t = Math.min(1, Math.max(0, progress))
  return 1 - (1 - t) ** 3
}

export function earningsCountCents(targetCents: number, elapsedMs: number, durationMs = EARNINGS_COUNT_MS): number {
  const safe = Math.max(0, Math.round(targetCents || 0))
  if (durationMs <= 0 || elapsedMs >= durationMs) return safe
  if (elapsedMs <= 0) return 0
  return Math.round(safe * earningsEaseOut(elapsedMs / durationMs))
}

export function earningsMoneyLabel(cents: number, emptyLabel = true): string {
  const formatted = formatDisplayMoney(cents)
  if (formatted) return formatted
  return emptyLabel ? 'None' : '$0'
}

export function earningsBarScale(valueCents: number, maxCents: number): number {
  const max = Math.max(0, maxCents)
  if (max <= 0) return 0
  return Math.min(1, Math.max(0, valueCents) / max)
}

export function previousStudioMonthKey(monthKey: string): string | null {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (!year || month < 1 || month > 12) return null
  if (month === 1) return `${year - 1}-12`
  return `${year}-${String(month - 1).padStart(2, '0')}`
}

export function studioMonthShortLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return monthKey
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
  return new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(date)
}

export function studioMonthName(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return monthKey
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, 1))
  return new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(date)
}

export function earningsChartMonths(months: StudioEarningsMonth[]): StudioEarningsMonth[] {
  if (months.length < EARNINGS_CHART_MIN_MONTHS) return []
  return months.slice(0, EARNINGS_CHART_MAX_MONTHS).slice().reverse()
}

export function earningsReceivedChipLabel({
  monthCount,
  currentMonthKey,
  thisMonthReceivedCents,
  months,
}: {
  monthCount: number
  currentMonthKey: string
  thisMonthReceivedCents: number
  months: Array<Pick<StudioEarningsMonth, 'key' | 'receivedCents'>>
}): string | null {
  if (monthCount <= 0 || monthCount >= EARNINGS_CHART_MIN_MONTHS) return null
  const previousKey = previousStudioMonthKey(currentMonthKey)
  if (!previousKey) return null
  const previous = months.find((month) => month.key === previousKey)
  if (!previous) return null
  const delta = Math.round(thisMonthReceivedCents) - Math.round(previous.receivedCents)
  const amount = formatDisplayMoney(Math.abs(delta)) || '$0'
  const monthName = studioMonthName(previousKey)
  if (delta > 0) return `Up ${amount} from ${monthName}`
  if (delta < 0) return `Down ${amount} from ${monthName}`
  return `Same as ${monthName}`
}

export function earningsChartLayout(monthCount: number, chipLabel: string | null): EarningsChartLayout {
  if (monthCount <= 0) return 'empty'
  if (monthCount >= EARNINGS_CHART_MIN_MONTHS) return 'bars'
  return chipLabel ? 'chip' : 'plain'
}

export function earningsBarAmountLabel(cents: number): string {
  return formatDisplayMoney(cents) || '$0'
}
