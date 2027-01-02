export const PWA_CACHE_VERSION = 'leiselrose-pwa-v4'
export const PWA_SW_CACHE_CONTROL = 'no-cache, no-store, must-revalidate'
export const PWA_PRIVATE_CACHE_CONTROL = 'private, no-store, max-age=0, must-revalidate'

export const PWA_PRECACHE_URLS = [
  '/offline.html',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/apple-touch-icon.png',
] as const

const PRIVATE_PATH_PREFIXES = ['/studio', '/my-nails', '/login', '/admin', '/api/'] as const

export type PwaRequestLike = {
  method?: string
  url: string
  headers?: { get(name: string): string | null }
  destination?: string
  mode?: string
}

function header(request: PwaRequestLike, name: string): string {
  return request.headers?.get(name) || request.headers?.get(name.toLowerCase()) || ''
}

function isSafeMethod(method: string | undefined): boolean {
  const value = (method || 'GET').toUpperCase()
  return value === 'GET' || value === 'HEAD'
}

export function isRangeRequest(request: PwaRequestLike): boolean {
  return Boolean(header(request, 'range') || header(request, 'Range'))
}

export function isRscRequest(request: PwaRequestLike, url: URL): boolean {
  if (header(request, 'rsc') === '1' || header(request, 'RSC') === '1') return true
  if (header(request, 'next-router-state-tree') || header(request, 'Next-Router-State-Tree')) {
    return true
  }
  if (header(request, 'next-router-prefetch') || header(request, 'Next-Router-Prefetch')) {
    return true
  }
  if (url.searchParams.has('_rsc')) return true
  const accept = header(request, 'accept') || header(request, 'Accept')
  return accept.includes('text/x-component')
}

export function isPrivateAppPath(pathname: string): boolean {
  return PRIVATE_PATH_PREFIXES.some(
    (prefix) => pathname === prefix.replace(/\/$/, '') || pathname.startsWith(prefix),
  )
}

export function isMediaPath(pathname: string): boolean {
  return pathname.startsWith('/api/media/')
}

export function isHashedStaticAsset(pathname: string): boolean {
  return pathname.startsWith('/_next/static/')
}

function isDocumentNavigation(request: PwaRequestLike): boolean {
  return request.mode === 'navigate' || request.destination === 'document'
}

export function isLaunchDocument(request: PwaRequestLike, url: URL): boolean {
  return isDocumentNavigation(request) && url.pathname === '/' && url.search === ''
}

export function shouldBypassServiceWorker(request: PwaRequestLike): boolean {
  if (!isSafeMethod(request.method)) return true
  if (isRangeRequest(request)) return true
  return false
}

export function shouldNetworkOnly(request: PwaRequestLike, url: URL): boolean {
  if (isLaunchDocument(request, url)) return false
  if (isDocumentNavigation(request)) return true
  if (isRscRequest(request, url)) return true
  if (isPrivateAppPath(url.pathname)) return true
  if (isMediaPath(url.pathname)) return true
  if (url.pathname === '/sw.js' || url.pathname === '/manifest.webmanifest') return true
  return false
}

export function shouldCacheFirstStatic(request: PwaRequestLike, url: URL): boolean {
  if (shouldNetworkOnly(request, url)) return false
  return isHashedStaticAsset(url.pathname)
}

export function apiPathNeedsPrivateCache(pathname: string): boolean {
  return pathname.startsWith('/api/') && !isMediaPath(pathname)
}
