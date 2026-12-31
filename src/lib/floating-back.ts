import {
  parentRouteForPath,
  previousPathFor,
  resolveBackHref,
} from '@/lib/back-breadcrumb'

const STUDIO_TAB_PATHS = new Set([
  '/studio/activity',
  '/studio/sets',
  '/studio/clients',
  '/studio/admins',
  '/studio/appointments',
  '/studio/sms',
])

const FLOATING_BACK_OVERLAY_SELECTOR = [
  'html.is-overlay-open',
  '.nav-drawer.is-open',
  '.photo-viewer',
  '.lightbox',
  '.share-sheet',
  '.studio-more',
  '.sticky-save',
].join(', ')

function normalizeFloatingBackPath(pathname: string): string {
  const path = (pathname.split('?')[0] || '/').trim() || '/'
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1)
  return path.startsWith('/') ? path : `/${path}`
}

export function shouldShowFloatingBack(pathname: string): boolean {
  return normalizeFloatingBackPath(pathname) !== '/'
}

export function shouldUseInAppHistoryBack(opts: {
  currentPath: string
  previousPath?: string | null
  historyLength: number
}): boolean {
  if (opts.historyLength <= 1) return false
  const current = normalizeFloatingBackPath(opts.currentPath)
  const previous = opts.previousPath ? normalizeFloatingBackPath(opts.previousPath) : ''
  if (!previous || previous === current) return false
  return previous.startsWith('/')
}

export function floatingBackFallbackHref(opts: {
  pathname: string
  previousPath?: string | null
  lookbookQuery?: string | null
}): string {
  const path = normalizeFloatingBackPath(opts.pathname)
  if (
    path === '/lookbook' ||
    path === '/my-nails' ||
    path === '/legal' ||
    path === '/privacy' ||
    path === '/terms' ||
    path === '/sms-policy' ||
    path === '/login' ||
    path === '/studio'
  ) {
    return '/'
  }
  if (STUDIO_TAB_PATHS.has(path)) return '/studio'
  return resolveBackHref({
    pathname: path,
    modelFallbackHref: parentRouteForPath(path, opts.previousPath),
    lookbookQuery: opts.lookbookQuery,
  })
}

export function resolveFloatingBackAction(opts: {
  pathname: string
  previousPath?: string | null
  historyLength: number
  lookbookQuery?: string | null
}): { type: 'history' } | { type: 'fallback'; href: string } {
  if (
    shouldUseInAppHistoryBack({
      currentPath: opts.pathname,
      previousPath: opts.previousPath,
      historyLength: opts.historyLength,
    })
  ) {
    return { type: 'history' }
  }
  return {
    type: 'fallback',
    href: floatingBackFallbackHref({
      pathname: opts.pathname,
      previousPath: opts.previousPath,
      lookbookQuery: opts.lookbookQuery,
    }),
  }
}

export function readFloatingBackPreviousPath(
  storage: Pick<Storage, 'getItem'> | null | undefined,
  pathname: string,
  referrer: string,
  origin: string,
): string | null {
  return previousPathFor(storage, pathname, referrer, origin)
}

export function overlayBlocksFloatingBack(
  root: ParentNode | Document | null | undefined,
): boolean {
  if (!root || typeof root.querySelector !== 'function') return false
  return Boolean(root.querySelector(FLOATING_BACK_OVERLAY_SELECTOR))
}
