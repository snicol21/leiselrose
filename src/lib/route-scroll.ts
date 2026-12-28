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
const NAV_SCROLL_TOP_TIMEOUT_MS = 1200

let pendingNavScrollToTopKey: string | null = null
let pendingNavScrollToTopTimer = 0

export type PrimaryNavClickLike = {
  defaultPrevented: boolean
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  preventDefault?: () => void
}

export type PrimaryNavClickResult = 'ignored' | 'tap-to-top' | 'navigate-top'

type NavLocationLike = {
  origin: string
  pathname: string
  search: string
}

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

export function clearNavScrollToTop(): void {
  pendingNavScrollToTopKey = null
  if (pendingNavScrollToTopTimer && typeof window !== 'undefined') {
    window.clearTimeout(pendingNavScrollToTopTimer)
  }
  pendingNavScrollToTopTimer = 0
}

export function peekNavScrollToTopKey(): string | null {
  return pendingNavScrollToTopKey
}

export function requestNavScrollToTop(key: string): void {
  if (!key) return
  pendingNavScrollToTopKey = key
  if (typeof window === 'undefined') return
  if (pendingNavScrollToTopTimer) window.clearTimeout(pendingNavScrollToTopTimer)
  pendingNavScrollToTopTimer = window.setTimeout(() => {
    pendingNavScrollToTopTimer = 0
    if (pendingNavScrollToTopKey === key) pendingNavScrollToTopKey = null
  }, NAV_SCROLL_TOP_TIMEOUT_MS)
}

export function consumeNavScrollToTop(destinationKey: string): boolean {
  if (!pendingNavScrollToTopKey || pendingNavScrollToTopKey !== destinationKey) return false
  clearNavScrollToTop()
  return true
}

function shouldHandlePrimaryNavClick(event: PrimaryNavClickLike): boolean {
  if (event.defaultPrevented) return false
  if (event.button !== 0) return false
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  return true
}

function parseNavHref(href: string, origin: string): URL | null {
  try {
    return new URL(href, origin)
  } catch {
    return null
  }
}

function currentNavLocation(): NavLocationLike | null {
  if (typeof window === 'undefined') return null
  return {
    origin: window.location.origin,
    pathname: window.location.pathname,
    search: window.location.search,
  }
}

function isPrimaryNavTapToTop(href: string, location: NavLocationLike): boolean {
  const next = parseNavHref(href, location.origin)
  if (!next || next.origin !== location.origin) return false
  return next.pathname === location.pathname && next.search === (location.search || '')
}

export function navTapToTopBehavior(
  media: Pick<MediaQueryList, 'matches'> | null | undefined,
): ScrollBehavior {
  return media?.matches ? 'auto' : 'smooth'
}

export function scrollWindowToTop(behavior: ScrollBehavior = 'auto'): void {
  if (typeof window === 'undefined') return
  const scrollTo = window.scrollTo.bind(window) as ScrollToFn
  try {
    scrollTo({ top: 0, left: 0, behavior })
  } catch {
    try {
      scrollTo(0, 0)
    } catch {
      // Offset assignment below still forces the viewport when motion is instant.
    }
  }
  if (behavior !== 'auto' || typeof document === 'undefined') return
  if (document.documentElement) {
    document.documentElement.scrollTop = 0
    document.documentElement.scrollLeft = 0
  }
  if (document.body) {
    document.body.scrollTop = 0
    document.body.scrollLeft = 0
  }
}

function applyPendingNavScrollToTop(destinationKey: string): boolean {
  if (!consumeNavScrollToTop(destinationKey)) return false
  rememberRouteScroll(destinationKey, 0)
  resetScrollToTop()
  return true
}

function scheduleSamePathNavScroll(startPathname: string, destinationKey: string): void {
  if (typeof window === 'undefined') return
  const started = Date.now()

  const tick = () => {
    if (typeof window === 'undefined') return
    if (window.location.pathname !== startPathname) return
    if (peekNavScrollToTopKey() !== destinationKey) return
    const currentKey = routeScrollKey(window.location.pathname, window.location.search)
    if (currentKey === destinationKey) {
      applyPendingNavScrollToTop(destinationKey)
      return
    }
    if (Date.now() - started < NAV_SCROLL_TOP_TIMEOUT_MS) {
      window.requestAnimationFrame(tick)
      return
    }
    if (peekNavScrollToTopKey() === destinationKey) clearNavScrollToTop()
  }

  window.requestAnimationFrame(tick)
}

export function handlePrimaryNavClick(
  event: PrimaryNavClickLike,
  href: string,
  location: NavLocationLike | null = currentNavLocation(),
): PrimaryNavClickResult {
  if (!location || !shouldHandlePrimaryNavClick(event)) return 'ignored'
  const next = parseNavHref(href, location.origin)
  if (!next || next.origin !== location.origin) return 'ignored'

  if (isPrimaryNavTapToTop(href, location)) {
    event.preventDefault?.()
    const reduceMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scrollWindowToTop(navTapToTopBehavior({ matches: reduceMotion }))
    rememberRouteScroll(routeScrollKey(location.pathname, location.search), 0)
    return 'tap-to-top'
  }

  const destinationKey = routeScrollKey(next.pathname, next.search)
  requestNavScrollToTop(destinationKey)
  if (next.pathname === location.pathname) {
    scheduleSamePathNavScroll(location.pathname, destinationKey)
  }
  return 'navigate-top'
}

export function clearRouteScrollMemory(): void {
  clearNavScrollToTop()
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
