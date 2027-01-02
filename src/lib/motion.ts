export const DOUBLE_TAP_FAVORITE_MS = 280
const DOUBLE_TAP_SLOP_PX = 28
const SET_SWIPE_EDGE_PX = 28
const SET_SWIPE_AXIS_LOCK_PX = 12
const SET_SWIPE_THRESHOLD_PX = 56
export const TAB_SHIFT_MS = 180
export const SET_FAVORITE_EVENT = 'lr-set-favorite'
export const RETURNING_COVER_EVENT = 'lr-returning-cover'

let returningCoverSetId: string | null = null

export function setReturningCoverSetId(id: string | null) {
  returningCoverSetId = id
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(RETURNING_COVER_EVENT))
  }
}

export function getReturningCoverSetId() {
  return returningCoverSetId
}

export function motionPrefersReduced(
  media: Pick<MediaQueryList, 'matches'> | null | undefined = typeof window === 'undefined'
    ? null
    : window.matchMedia('(prefers-reduced-motion: reduce)'),
): boolean {
  return Boolean(media?.matches)
}

export function setCoverTransitionName(id: string | number): string {
  return `set-cover-${id}`
}

export function lookbookSetPath(id: string | number, query = ''): string {
  const trimmed = query.startsWith('?') ? query.slice(1) : query
  return trimmed ? `/lookbook/${id}?${trimmed}` : `/lookbook/${id}`
}

export function isLookbookSetPath(pathname: string): boolean {
  return /^\/lookbook\/[^/]+$/.test(pathname)
}

export function isMainTabPath(pathname: string): boolean {
  if (pathname === '/' || pathname === '/lookbook' || pathname === '/my-nails') return true
  return (
    pathname === '/studio' ||
    pathname === '/studio/activity' ||
    pathname === '/studio/sets' ||
    pathname === '/studio/clients' ||
    pathname === '/studio/admins' ||
    pathname === '/studio/appointments' ||
    pathname === '/studio/sms' ||
    pathname === '/studio/earnings'
  )
}

export function shouldIgnoreSetSwipeStart(clientX: number, width: number): boolean {
  return clientX <= SET_SWIPE_EDGE_PX || clientX >= width - SET_SWIPE_EDGE_PX
}

export function setSwipeAxis(dx: number, dy: number): 'pending' | 'horizontal' | 'vertical' {
  if (Math.hypot(dx, dy) < SET_SWIPE_AXIS_LOCK_PX) return 'pending'
  return Math.abs(dx) > Math.abs(dy) * 1.15 ? 'horizontal' : 'vertical'
}

export function setSwipeDirection(dx: number): 'prev' | 'next' | null {
  if (dx <= -SET_SWIPE_THRESHOLD_PX) return 'next'
  if (dx >= SET_SWIPE_THRESHOLD_PX) return 'prev'
  return null
}

export function isDoubleTap(
  previous: { t: number; x: number; y: number } | null,
  next: { t: number; x: number; y: number },
): boolean {
  if (!previous) return false
  if (next.t - previous.t > DOUBLE_TAP_FAVORITE_MS) return false
  return Math.hypot(next.x - previous.x, next.y - previous.y) <= DOUBLE_TAP_SLOP_PX
}

export function lightFavoriteHaptic(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  try {
    navigator.vibrate(12)
  } catch {
  }
}
