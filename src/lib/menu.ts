export const MENU_SCROLL_CLOSE_DELTA = 12

export function shouldCloseMenuOnScroll(
  startY: number,
  currentY: number,
  threshold = MENU_SCROLL_CLOSE_DELTA,
): boolean {
  return Math.abs(currentY - startY) > threshold
}

/**
 * Path-keyed overlays stay open only while the stored route still matches.
 * Drop the stored route as soon as navigation leaves it so returning later
 * cannot reopen the sheet.
 */
export function overlayPathAfterNavigation(
  openForPath: string | null,
  pathname: string,
): string | null {
  return openForPath === pathname ? openForPath : null
}
