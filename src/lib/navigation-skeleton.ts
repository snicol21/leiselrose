import { LOADING_MIN_VISIBLE_MS, LOADING_SHOW_DELAY_MS } from '@/lib/delayed-loading'

export const NAVIGATION_SKELETON_SHOW_DELAY_MS = LOADING_SHOW_DELAY_MS
export const NAVIGATION_SKELETON_MIN_VISIBLE_MS = LOADING_MIN_VISIBLE_MS
export const NAVIGATION_SKELETON_RECOVER_MS = 8000
export const LOGIN_SKELETON_RECOVER_MS = 2000

export function navigationSkeletonRecoverMs(pendingPath: string | null): number {
  return pendingPath === '/login' ? LOGIN_SKELETON_RECOVER_MS : NAVIGATION_SKELETON_RECOVER_MS
}

export function shouldClearCommittedNavigationSkeleton(opts: {
  pendingPath: string | null
  currentPathname: string
  destinationReady: boolean
  originPathname?: string | null
  pendingForMs?: number
}): boolean {
  if (!opts.pendingPath || !opts.destinationReady) return false
  if (opts.currentPathname === opts.pendingPath) return true
  if (
    opts.originPathname &&
    opts.currentPathname !== opts.originPathname &&
    opts.currentPathname !== opts.pendingPath
  ) {
    return true
  }
  return (
    opts.pendingPath === '/login' &&
    opts.currentPathname !== '/login' &&
    (opts.pendingForMs ?? 0) >= LOGIN_SKELETON_RECOVER_MS
  )
}

export function isRouteDestinationReady(scope: ParentNode | Document | null): boolean {
  if (!scope || typeof scope.querySelector !== 'function') return false
  const enter = scope.querySelector('.page-enter')
  if (!enter) return false
  if (enter.querySelector('.rose-loader')) return false
  return Boolean(enter.querySelector('h1')) || (enter.textContent || '').trim().length > 20
}
