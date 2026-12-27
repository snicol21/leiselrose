import { lookbookListHref } from './lookbook-filters'

type BreadcrumbItem = {
  label: string
  href?: string
}

export type BackBreadcrumbModel = {
  fallbackHref: string
  parentLabel: string
  crumbs: BreadcrumbItem[]
}

const TOP_LEVEL_PATHS = new Set([
  '/',
  '/lookbook',
  '/my-nails',
  '/studio',
  '/studio/activity',
  '/studio/sets',
  '/studio/clients',
  '/studio/admins',
  '/studio/appointments',
  '/studio/sms',
])

const BACK_BREADCRUMB_PREV_KEY = 'lr-back-breadcrumb-prev'
const BACK_BREADCRUMB_CURRENT_KEY = 'lr-back-breadcrumb-current'

function normalizePathname(pathname: string): string {
  const path = (pathname.split('?')[0] || '/').trim() || '/'
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1)
  return path.startsWith('/') ? path : `/${path}`
}

export function shouldShowBackBreadcrumb(pathname: string): boolean {
  const path = normalizePathname(pathname)
  if (TOP_LEVEL_PATHS.has(path)) return false
  if (path.startsWith('/lookbook/')) return true
  if (path.startsWith('/sets/')) return true
  if (path.startsWith('/my-nails/')) return true
  if (path === '/login' || path === '/legal' || path.startsWith('/invite/') || path.startsWith('/refer/')) return true
  if (path.startsWith('/receipt/')) return true
  if (path.startsWith('/studio/sets/')) return true
  if (path.startsWith('/studio/clients/')) return true
  if (path.startsWith('/studio/appointments/')) return true
  return false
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

export function applyLookbookReturnHref(
  model: BackBreadcrumbModel,
  pathname: string,
  savedQuery?: string | null,
): BackBreadcrumbModel {
  const path = normalizePathname(pathname)
  if (!path.startsWith('/lookbook/')) return model
  const href = lookbookListHref(savedQuery)
  return {
    ...model,
    fallbackHref: href,
    crumbs: model.crumbs.map((crumb, index) => (index === 0 ? { ...crumb, href } : crumb)),
  }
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
    path.startsWith('/invite/') ||
    path.startsWith('/refer/') ||
    path.startsWith('/receipt/')
  ) {
    return '/'
  }
  return '/'
}

function parentLabelForPath(pathname: string, previousPath?: string | null): string {
  const path = normalizePathname(pathname)
  const previous = previousPath ? normalizePathname(previousPath) : null

  if (path.startsWith('/lookbook/')) return 'Lookbook'
  if (path.startsWith('/sets/')) {
    if (previous === '/my-nails' || previous?.startsWith('/my-nails/')) return 'My Nails'
    return 'Sets'
  }
  if (path.startsWith('/my-nails/')) return 'My Nails'
  if (path === '/studio/sets/new' || path.startsWith('/studio/sets/')) return 'Sets'
  if (/^\/studio\/clients\/[^/]+\/preview$/.test(path)) return 'Client'
  if (path.startsWith('/studio/clients/')) return 'Clients'
  if (path.startsWith('/studio/appointments/')) return 'Appointments'
  if (path === '/login' || path === '/legal' || path.startsWith('/invite/') || path.startsWith('/refer/')) return 'Home'
  if (path.startsWith('/receipt/')) return 'Home'
  return 'Back'
}

function currentLabelForPath(pathname: string, currentLabel?: string): string {
  const trimmed = currentLabel?.trim()
  if (trimmed) return trimmed
  const path = normalizePathname(pathname)
  if (path === '/studio/sets/new') return 'New set'
  if (path === '/studio/clients/new') return 'New client'
  if (path === '/studio/appointments/new') return 'New appointment'
  if (path.endsWith('/preview')) return 'Preview'
  if (path === '/login') return 'Sign in'
  if (path === '/legal') return 'Legal'
  if (path.startsWith('/refer/')) return 'Invite'
  if (path.startsWith('/receipt/')) return 'Receipt'
  if (path.startsWith('/studio/sets/')) return 'Set'
  if (path.startsWith('/studio/clients/')) return 'Client'
  if (path.startsWith('/studio/appointments/')) return 'Appointment'
  return 'Details'
}

export function backBreadcrumbForPath(
  pathname: string,
  currentLabel?: string,
  previousPath?: string | null,
): BackBreadcrumbModel | null {
  const path = normalizePathname(pathname)
  if (!shouldShowBackBreadcrumb(path)) return null

  const parentLabel = parentLabelForPath(path, previousPath)
  const fallbackHref = parentRouteForPath(path, previousPath)
  const current = currentLabelForPath(path, currentLabel)
  const crumbs: BreadcrumbItem[] = [{ label: parentLabel, href: fallbackHref }]

  if (/^\/studio\/clients\/[^/]+\/preview$/.test(path)) {
    const clientHref = path.replace(/\/preview$/, '')
    crumbs[0] = { label: 'Clients', href: '/studio/clients' }
    crumbs.push({ label: currentLabel?.trim() || 'Client', href: clientHref })
    crumbs.push({ label: 'Preview' })
    return {
      fallbackHref: clientHref,
      parentLabel: currentLabel?.trim() || 'Client',
      crumbs,
    }
  }

  crumbs.push({ label: current })
  return { fallbackHref, parentLabel, crumbs }
}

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
    // Ignore quota or private-mode storage failures.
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
