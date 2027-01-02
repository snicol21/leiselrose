import { formatDisplayMoney } from '@/lib/analytics'

export const EARNINGS_COUNT_MS = 600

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
