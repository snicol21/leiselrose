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
const ROUTE_SCROLL_STORAGE_PREFIX = 'lr-route-scroll:'

function storageKey(key: string) {
  return `${ROUTE_SCROLL_STORAGE_PREFIX}${key}`
}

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
  const next = Math.max(0, top)
  routeScrollMemory.set(key, next)
  try {
    sessionStorage.setItem(storageKey(key), String(next))
  } catch {
    // Ignore quota or private-mode storage failures.
  }
}

export function readRouteScroll(key: string): number {
  if (routeScrollMemory.has(key)) return routeScrollMemory.get(key) ?? 0
  try {
    const raw = sessionStorage.getItem(storageKey(key))
    const parsed = raw == null ? 0 : Number(raw)
    if (Number.isFinite(parsed) && parsed > 0) {
      routeScrollMemory.set(key, parsed)
      return parsed
    }
  } catch {
    // Fall through to the default top offset.
  }
  return 0
}

export function clearRouteScrollMemory(): void {
  routeScrollMemory.clear()
  try {
    const keys: string[] = []
    for (let index = 0; index < sessionStorage.length; index += 1) {
      const key = sessionStorage.key(index)
      if (key?.startsWith(ROUTE_SCROLL_STORAGE_PREFIX)) keys.push(key)
    }
    for (const key of keys) sessionStorage.removeItem(key)
  } catch {
    // Ignore storage access failures.
  }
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
  if (typeof node.scrollTo === 'function') {
    scrollWithInstantFallback(node.scrollTo.bind(node) as ScrollToFn, top)
  }
  node.scrollTop = top
  node.scrollLeft = 0
}

function documentScrollHeight(): number {
  if (typeof document === 'undefined') return 0
  const doc = document.documentElement
  const body = document.body
  return Math.max(doc?.scrollHeight || 0, body?.scrollHeight || 0)
}

export function getActiveScrollTop(): number {
  if (typeof window === 'undefined') return 0
  return window.scrollY || document.documentElement?.scrollTop || 0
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

function scrollDocumentTo(top: number): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  scrollWithInstantFallback(window.scrollTo.bind(window) as ScrollToFn, top)
  scrollNodeTo(document.documentElement, top)
  scrollNodeTo(document.body, top)
  if (document.scrollingElement && document.scrollingElement !== document.documentElement) {
    scrollNodeTo(document.scrollingElement, top)
  }
}

export function resetScrollToTop(options?: { nudge?: boolean }): void {
  scrollDocumentTo(0)
  if (options?.nudge !== false) scheduleScrollTileNudge()
}

export function restoreRouteScroll(top: number, options?: { nudge?: boolean }): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return

  const next = clampScrollTop(top, documentScrollHeight(), window.innerHeight || 0)
  scrollDocumentTo(next)
  if (options?.nudge !== false) scheduleScrollTileNudge()
}
