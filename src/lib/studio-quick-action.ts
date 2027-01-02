export const STUDIO_UNDO_MS = 5000
const STUDIO_SWIPE_EDGE_PX = 28
const STUDIO_SWIPE_LOCK_PX = 10
const STUDIO_SWIPE_OPEN_RATIO = 0.42
const STUDIO_SWIPE_COMMIT_RATIO = 0.72

export function swipeOffsetPx(deltaX: number, actionsWidth: number): number {
  if (actionsWidth <= 0) return 0
  return Math.max(-actionsWidth, Math.min(0, deltaX))
}

export function swipeShouldOpen(offsetPx: number, actionsWidth: number): boolean {
  if (actionsWidth <= 0) return false
  return Math.abs(offsetPx) >= actionsWidth * STUDIO_SWIPE_OPEN_RATIO
}

export function swipeShouldCommit(offsetPx: number, actionsWidth: number): boolean {
  if (actionsWidth <= 0) return false
  return Math.abs(offsetPx) >= actionsWidth * STUDIO_SWIPE_COMMIT_RATIO
}

export function swipeStartsOnEdge(clientX: number, edgePx = STUDIO_SWIPE_EDGE_PX): boolean {
  return clientX <= edgePx
}

export function swipeLocksHorizontal(deltaX: number, deltaY: number, lockPx = STUDIO_SWIPE_LOCK_PX): boolean | null {
  const absX = Math.abs(deltaX)
  const absY = Math.abs(deltaY)
  if (absX < lockPx && absY < lockPx) return null
  return absX > absY
}
