import { LOADING_MIN_VISIBLE_MS, LOADING_SHOW_DELAY_MS } from '@/lib/delayed-loading'

export const NAVIGATION_SKELETON_SHOW_DELAY_MS = LOADING_SHOW_DELAY_MS
export const NAVIGATION_SKELETON_MIN_VISIBLE_MS = LOADING_MIN_VISIBLE_MS
export const NAVIGATION_SKELETON_RECOVER_MS = 8000

export function shouldRevealNavigationSkeleton(opts: {
  startHref: string
  currentHref: string
}): boolean {
  return Boolean(opts.startHref) && opts.startHref === opts.currentHref
}

export function shouldClearCommittedNavigationSkeleton(opts: {
  pendingPath: string | null
  currentPathname: string
  destinationReady: boolean
}): boolean {
  if (!opts.pendingPath) return false
  return opts.currentPathname === opts.pendingPath && opts.destinationReady
}

export function isRouteDestinationReady(scope: ParentNode | Document | null): boolean {
  if (!scope || typeof scope.querySelector !== 'function') return false
  const enter = scope.querySelector('.page-enter')
  if (!enter) return false
  return !enter.querySelector('.skeleton-screen, .rose-loader, .delayed-loading')
}
