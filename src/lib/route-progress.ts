import { LOADING_SHOW_DELAY_MS } from '@/lib/delayed-loading'

export type RouteClickIntent = {
  href: string | null
  currentUrl: string
  origin: string
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  defaultPrevented: boolean
  target: string | null
  download: boolean
}

export const ROUTE_PROGRESS_TIMEOUT_MS = 8000
export const ROUTE_PROGRESS_SHOW_DELAY_MS = LOADING_SHOW_DELAY_MS
export const ROUTE_PROGRESS_START_EVENT = 'leiselrose:route-progress-start'

type ShowTimerId = ReturnType<typeof setTimeout>

export type RouteProgressShowDelay = {
  getStartKey: () => string | null
  isShown: () => boolean
  start: (key: string, onShow: () => void) => void
  finish: () => boolean
  cancel: () => void
}

export function createRouteProgressShowDelay(
  delayMs: number = ROUTE_PROGRESS_SHOW_DELAY_MS,
): RouteProgressShowDelay {
  let startKey: string | null = null
  let shown = false
  let showTimer: ShowTimerId | 0 = 0

  function clearShowTimer() {
    if (!showTimer) return
    clearTimeout(showTimer)
    showTimer = 0
  }

  return {
    getStartKey: () => startKey,
    isShown: () => shown,
    start(key, onShow) {
      clearShowTimer()
      startKey = key
      shown = false
      showTimer = setTimeout(() => {
        showTimer = 0
        if (!startKey) return
        shown = true
        onShow()
      }, delayMs)
    },
    finish() {
      const wasShown = shown && startKey !== null
      clearShowTimer()
      startKey = null
      shown = false
      return wasShown
    },
    cancel() {
      clearShowTimer()
      startKey = null
      shown = false
    },
  }
}

export function requestRouteProgress(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(ROUTE_PROGRESS_START_EVENT))
}

export function routeKey(pathname: string, search = ''): string {
  const query = search.startsWith('?') ? search.slice(1) : search
  return query ? `${pathname}?${query}` : pathname
}

function routeKeyFromUrl(url: URL): string {
  return routeKey(url.pathname, url.search)
}

function parseUrl(value: string, base: string): URL | null {
  try {
    return new URL(value, base)
  } catch {
    return null
  }
}

export function resolveClickedUrl(href: string, currentUrl: string): URL | null {
  return parseUrl(href, currentUrl)
}

export function isSameDocumentHashChange(currentUrl: string, nextUrl: string, base = currentUrl): boolean {
  const current = parseUrl(currentUrl, base)
  const next = parseUrl(nextUrl, current?.href || base)
  if (!current || !next) return false
  if (current.origin !== next.origin) return false
  return routeKeyFromUrl(current) === routeKeyFromUrl(next)
}

export function isSamePageHashLink(href: string | null | undefined, currentUrl: string): boolean {
  const value = (href || '').trim()
  if (!value) return false
  if (value.startsWith('#')) return value.length > 1
  const current = parseUrl(currentUrl, currentUrl)
  const next = parseUrl(value, current?.href || currentUrl)
  if (!current || !next) return false
  if (next.origin !== current.origin) return false
  return (
    next.pathname === current.pathname &&
    next.search === current.search &&
    Boolean(next.hash)
  )
}

export function shouldStartRouteProgress(intent: RouteClickIntent): boolean {
  if (intent.defaultPrevented) return false
  if (intent.button !== 0) return false
  if (intent.metaKey || intent.ctrlKey || intent.shiftKey || intent.altKey) return false
  if (!intent.href) return false
  if (intent.download) return false

  const target = (intent.target || '').trim().toLowerCase()
  if (target && target !== '_self') return false
  if (isSamePageHashLink(intent.href, intent.currentUrl)) return false

  const current = parseUrl(intent.currentUrl, intent.origin)
  const next = parseUrl(intent.href, current?.href || intent.currentUrl)
  if (!next || !current) return false
  if (next.origin !== current.origin) return false
  if (next.protocol !== 'http:' && next.protocol !== 'https:') return false
  if (isSameDocumentHashChange(current.href, next.href, current.href)) return false

  return routeKeyFromUrl(next) !== routeKeyFromUrl(current)
}

export function shouldFinishRouteProgress(startKey: string | null, committedKey: string): boolean {
  return startKey !== null && startKey !== committedKey
}
