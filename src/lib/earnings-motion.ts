import { formatDisplayMoney, type StudioEarningsMonth } from '@/lib/analytics'

export const EARNINGS_COUNT_MS = 600
const EARNINGS_CHART_MIN_MONTHS = 3
const EARNINGS_CHART_MAX_MONTHS = 12
export const EARNINGS_LAYOUT_STORAGE_KEY = 'lr-earnings-layout'

export type EarningsChartLayout = 'bars' | 'plain' | 'empty'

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

const STUDIO_MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const
const STUDIO_MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const

function studioMonthIndex(monthKey: string): number | null {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey)
  if (!match) return null
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return month - 1
}

export function studioMonthShortLabel(monthKey: string): string {
  const index = studioMonthIndex(monthKey)
  return index == null ? monthKey : STUDIO_MONTH_SHORT[index] || monthKey
}

export function studioMonthName(monthKey: string): string {
  const index = studioMonthIndex(monthKey)
  return index == null ? monthKey : STUDIO_MONTH_LONG[index] || monthKey
}

export function earningsMonthReceivedCents(
  month: Pick<StudioEarningsMonth, 'receivedCents' | 'chargedCents' | 'tipsCents'>,
): number {
  const received = Math.max(0, Math.round(month.receivedCents || 0))
  if (received) return received
  return Math.max(0, Math.round(month.chargedCents || 0)) + Math.max(0, Math.round(month.tipsCents || 0))
}

export function earningsChartMonths(months: StudioEarningsMonth[]): StudioEarningsMonth[] {
  if (months.length < EARNINGS_CHART_MIN_MONTHS) return []
  return months.slice(0, EARNINGS_CHART_MAX_MONTHS).slice().reverse()
}

export function earningsChartLayout(monthCount: number): EarningsChartLayout {
  if (monthCount <= 0) return 'empty'
  if (monthCount >= EARNINGS_CHART_MIN_MONTHS) return 'bars'
  return 'plain'
}

export function earningsBarAmountLabel(cents: number): string {
  return formatDisplayMoney(cents) || '$0'
}
