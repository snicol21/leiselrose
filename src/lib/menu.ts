export const MENU_SCROLL_CLOSE_DELTA = 12

export function shouldCloseMenuOnScroll(
  startY: number,
  currentY: number,
  threshold = MENU_SCROLL_CLOSE_DELTA,
): boolean {
  return Math.abs(currentY - startY) > threshold
}
