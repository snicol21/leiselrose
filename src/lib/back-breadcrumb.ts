import { lookbookListHref } from './lookbook-filters'

function normalizePathname(pathname: string): string {
  const path = (pathname.split('?')[0] || '/').trim() || '/'
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1)
  return path.startsWith('/') ? path : `/${path}`
}

export function canUseHistoryBack(opts: {
  referrer: string
  origin: string
  historyLength: number
}): boolean {
  if (opts.historyLength <= 1) return false
  if (!opts.referrer || !opts.origin) return false
  try {
    return new URL(opts.referrer).origin === opts.origin
  } catch {
    return false
  }
}

export function pathFromReferrer(referrer: string, origin: string): string | null {
  if (!referrer || !origin) return null
  try {
    const url = new URL(referrer)
    if (url.origin !== origin) return null
    return normalizePathname(url.pathname)
  } catch {
    return null
  }
}

export function resolveBackHref(opts: {
  pathname: string
  fallbackHref?: string | null
  modelFallbackHref?: string | null
  lookbookQuery?: string | null
}): string {
  const path = normalizePathname(opts.pathname)
  if (path.startsWith('/lookbook/')) return lookbookListHref(opts.lookbookQuery)
  const fallback = (opts.fallbackHref || opts.modelFallbackHref || '').trim()
  if (fallback) return fallback
  return parentRouteForPath(path)
}

export function parentRouteForPath(pathname: string, previousPath?: string | null): string {
  const path = normalizePathname(pathname)
  const previous = previousPath ? normalizePathname(previousPath) : null

  if (path.startsWith('/sets/')) {
    if (previous === '/my-nails' || previous?.startsWith('/my-nails/')) return '/my-nails'
    return '/lookbook'
  }
  if (path.startsWith('/lookbook/')) return '/lookbook'
  if (path.startsWith('/my-nails/')) return '/my-nails'
  if (path === '/studio/sets/new' || path.startsWith('/studio/sets/')) return '/studio/sets'
  if (path === '/studio/clients/new') return '/studio/clients'
  if (/^\/studio\/clients\/[^/]+\/preview$/.test(path)) {
    return path.replace(/\/preview$/, '')
  }
  if (path.startsWith('/studio/clients/')) return '/studio/clients'
  if (path === '/studio/appointments/new' || path.startsWith('/studio/appointments/')) {
    return '/studio/appointments'
  }
  if (path.startsWith('/studio/')) return '/studio'
  if (
    path === '/login' ||
    path === '/legal' ||
    path === '/privacy' ||
    path === '/terms' ||
    path === '/sms-policy' ||
    path.startsWith('/invite/') ||
    path.startsWith('/refer/') ||
    path.startsWith('/receipt/')
  ) {
    return '/'
  }
  return '/'
}

const BACK_BREADCRUMB_PREV_KEY = 'lr-back-breadcrumb-prev'
const BACK_BREADCRUMB_CURRENT_KEY = 'lr-back-breadcrumb-current'

function readStoredPath(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  key: string,
): string | null {
  if (!storage) return null
  try {
    const value = storage.getItem(key)
    return value ? normalizePathname(value) : null
  } catch {
    return null
  }
}

function writeStoredPath(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  key: string,
  path: string,
): void {
  if (!storage) return
  try {
    storage.setItem(key, normalizePathname(path))
  } catch {
  }
}

export function rememberPathVisit(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  pathname: string,
): string | null {
  const current = normalizePathname(pathname)
  const storedCurrent = readStoredPath(storage, BACK_BREADCRUMB_CURRENT_KEY)
  if (storedCurrent && storedCurrent !== current) {
    writeStoredPath(storage, BACK_BREADCRUMB_PREV_KEY, storedCurrent)
  }
  writeStoredPath(storage, BACK_BREADCRUMB_CURRENT_KEY, current)
  return readStoredPath(storage, BACK_BREADCRUMB_PREV_KEY)
}

export function previousPathFor(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  pathname: string,
  referrer: string,
  origin: string,
): string | null {
  const current = normalizePathname(pathname)
  const storedCurrent = readStoredPath(storage, BACK_BREADCRUMB_CURRENT_KEY)
  if (storedCurrent && storedCurrent !== current) return storedCurrent
  const storedPrev = readStoredPath(storage, BACK_BREADCRUMB_PREV_KEY)
  if (storedPrev && storedPrev !== current) return storedPrev
  return pathFromReferrer(referrer, origin)
}
