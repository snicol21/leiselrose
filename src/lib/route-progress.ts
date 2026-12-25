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
export const ROUTE_PROGRESS_START_EVENT = 'leiselrose:route-progress-start'

export function requestRouteProgress(): void {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(ROUTE_PROGRESS_START_EVENT))
}

export function routeKey(pathname: string, search = ''): string {
  const query = search.startsWith('?') ? search.slice(1) : search
  return query ? `${pathname}?${query}` : pathname
}

export function routeKeyFromUrl(url: URL): string {
  return routeKey(url.pathname, url.search)
}

function parseUrl(value: string, origin: string): URL | null {
  try {
    return new URL(value, origin)
  } catch {
    return null
  }
}

export function shouldStartRouteProgress(intent: RouteClickIntent): boolean {
  if (intent.defaultPrevented) return false
  if (intent.button !== 0) return false
  if (intent.metaKey || intent.ctrlKey || intent.shiftKey || intent.altKey) return false
  if (!intent.href) return false
  if (intent.download) return false

  const target = (intent.target || '').trim().toLowerCase()
  if (target && target !== '_self') return false

  const next = parseUrl(intent.href, intent.origin)
  const current = parseUrl(intent.currentUrl, intent.origin)
  if (!next || !current) return false
  if (next.origin !== current.origin) return false
  if (next.protocol !== 'http:' && next.protocol !== 'https:') return false

  return routeKeyFromUrl(next) !== routeKeyFromUrl(current)
}

export function shouldFinishRouteProgress(startKey: string | null, committedKey: string): boolean {
  return startKey !== null && startKey !== committedKey
}
