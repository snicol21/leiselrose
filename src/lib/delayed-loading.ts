export const LOADING_SHOW_DELAY_MS = 300
export const LOADING_MIN_VISIBLE_MS = 700

export function remainingMinVisibleMs(shownAt: number | null, now: number, minVisibleMs = LOADING_MIN_VISIBLE_MS): number {
  if (shownAt == null) return 0
  return Math.max(0, minVisibleMs - (now - shownAt))
}

export function shouldRevealLoading(elapsedMs: number, delayMs = LOADING_SHOW_DELAY_MS): boolean {
  return elapsedMs >= delayMs
}
