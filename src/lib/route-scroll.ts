import { SCROLL_ROOT_SELECTOR } from '@/lib/scroll-root'
import { scheduleScrollTileNudge } from '@/lib/scroll-tile-nudge'

export type RouteScrollIntent = {
  previousPathname: string | null
  nextPathname: string
  hash?: string | null
}

type ScrollToFn = {
  (options?: ScrollToOptions): void
  (x: number, y: number): void
}

type ScrollNode = {
  scrollTo?: ScrollToFn
  scrollTop: number
  scrollLeft: number
  scrollHeight?: number
  clientHeight?: number
}

type QueryNode = {
  querySelector?: (selector: string) => QueryNode | null
}

const routeScrollMemory = new Map<string, number>()

export function normalizeRouteHash(hash?: string | null): string {
  const value = (hash || '').trim()
  if (!value || value === '#') return ''
  return value.startsWith('#') ? value.slice(1) : value
}

export function shouldResetScrollOnRouteChange({
  previousPathname,
  nextPathname,
  hash,
}: RouteScrollIntent): boolean {
  if (previousPathname == null) return false
  if (previousPathname === nextPathname) return false
  if (normalizeRouteHash(hash)) return false
  return true
}

export function routeScrollKey(pathname: string, search = ''): string {
  const query = search.startsWith('?') ? search.slice(1) : search
  return query ? `${pathname}?${query}` : pathname
}

export function rememberRouteScroll(key: string, top: number): void {
  if (!key) return
  routeScrollMemory.set(key, Math.max(0, top))
}

export function readRouteScroll(key: string): number {
  return routeScrollMemory.get(key) ?? 0
}

export function clearRouteScrollMemory(): void {
  routeScrollMemory.clear()
}

export function clampScrollTop(top: number, scrollHeight: number, clientHeight: number): number {
  const max = Math.max(0, scrollHeight - clientHeight)
  return Math.min(Math.max(0, top), max)
}

function isScrollNode(node: unknown): node is ScrollNode {
  return Boolean(node && typeof node === 'object' && 'scrollTop' in node && 'scrollLeft' in node)
}

function scrollWithInstantFallback(scrollTo: ScrollToFn | undefined, top: number): void {
  if (typeof scrollTo !== 'function') return
  try {
    scrollTo({ top, left: 0, behavior: 'instant' })
  } catch {
    try {
      scrollTo(0, top)
    } catch {
      // Offset assignment below still forces the viewport to the target.
    }
  }
}

function scrollNodeTo(node: unknown, top: number): void {
  if (!isScrollNode(node)) return
  scrollWithInstantFallback(node.scrollTo, top)
  node.scrollTop = top
  node.scrollLeft = 0
}

function scrollRootNode(): ScrollNode | null {
  if (typeof document === 'undefined') return null
  const root = document.querySelector(SCROLL_ROOT_SELECTOR)
  return isScrollNode(root) ? root : null
}

function rootIsActiveScroller(root: ScrollNode | null): boolean {
  if (!root) return false
  if (typeof document === 'undefined' || typeof window === 'undefined') return true
  if (typeof HTMLElement === 'undefined' || !(root instanceof HTMLElement)) return true
  const overflowY = window.getComputedStyle(root).overflowY
  return overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay'
}

export function getActiveScrollTop(): number {
  const root = scrollRootNode()
  if (root && rootIsActiveScroller(root)) return root.scrollTop
  if (typeof window === 'undefined') return 0
  return window.scrollY || 0
}

export function isRouteScrollPending(
  scope: QueryNode | Document | null = typeof document === 'undefined' ? null : document,
): boolean {
  if (!scope || typeof scope.querySelector !== 'function') return false
  if (scope.querySelector('.is-route-pending')) return true
  if (scope.querySelector('.route-pending-skeleton')) return true

  const studio = scope.querySelector('.studio-shell')
  if (studio?.querySelector?.(':scope > .skeleton-screen')) return true

  return Boolean(scope.querySelector('.site-main > .page-enter > .skeleton-screen'))
}

export function resetScrollToTop(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  scrollWithInstantFallback(window.scrollTo.bind(window) as ScrollToFn, 0)
  scrollNodeTo(document.documentElement, 0)
  scrollNodeTo(document.body, 0)
  if (document.scrollingElement && document.scrollingElement !== document.documentElement) {
    scrollNodeTo(document.scrollingElement, 0)
  }

  scrollNodeTo(document.querySelector(SCROLL_ROOT_SELECTOR), 0)
  scheduleScrollTileNudge()
}

export function restoreRouteScroll(top: number): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const root = scrollRootNode()
  if (root && rootIsActiveScroller(root)) {
    const next = clampScrollTop(top, root.scrollHeight ?? top, root.clientHeight ?? 0)
    scrollNodeTo(root, next)
    scheduleScrollTileNudge()
    return
  }

  const doc = document.documentElement
  const next = clampScrollTop(top, doc?.scrollHeight ?? top, window.innerHeight || 0)
  scrollWithInstantFallback(window.scrollTo.bind(window) as ScrollToFn, next)
  if (doc) doc.scrollTop = next
  scheduleScrollTileNudge()
}
