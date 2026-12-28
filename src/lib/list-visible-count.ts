const LIST_VISIBLE_COUNT_PREFIX = 'lr-list-visible:'
const LIST_LOADED_PAGE_PREFIX = 'lr-list-page:'
export const LIST_LOADED_PAGE_MAX = 25

export type SessionStorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function sessionStorageOrNull(): SessionStorageLike | null {
  if (typeof window === 'undefined') return null
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

function normalizePathname(pathname: string): string {
  const path = (pathname.split('?')[0] || '/').trim() || '/'
  return path.startsWith('/') ? path : `/${path}`
}

function normalizeScope(scope: string): string {
  const trimmed = scope.trim()
  if (!trimmed) return ''
  return trimmed.startsWith('?') ? trimmed.slice(1) : trimmed
}

function listStorageKey(prefix: string, pathname: string, scope = ''): string {
  const path = normalizePathname(pathname)
  const query = normalizeScope(scope)
  return query ? `${prefix}${path}?${query}` : `${prefix}${path}`
}

export function listVisibleCountStorageKey(pathname: string, scope = ''): string {
  return listStorageKey(LIST_VISIBLE_COUNT_PREFIX, pathname, scope)
}

export function listLoadedPageStorageKey(pathname: string, scope = ''): string {
  return listStorageKey(LIST_LOADED_PAGE_PREFIX, pathname, scope)
}

function parseStoredPositiveInt(raw: string | null, minimum: number): number | null {
  if (!raw) return null
  const parsed = Number.parseInt(raw, 10)
  if (!Number.isFinite(parsed) || parsed < minimum) return null
  return parsed
}

function readStoredPositiveInt(
  storage: SessionStorageLike | null | undefined,
  key: string,
  fallback: number,
  minimum = fallback,
): number {
  if (!storage || !key) return fallback
  try {
    return parseStoredPositiveInt(storage.getItem(key), minimum) ?? fallback
  } catch {
    return fallback
  }
}

function rememberStoredPositiveInt(
  storage: SessionStorageLike | null | undefined,
  key: string,
  value: number,
  fallback: number,
): void {
  if (!storage || !key) return
  try {
    if (!Number.isFinite(value) || value <= fallback) storage.removeItem(key)
    else storage.setItem(key, String(Math.floor(value)))
  } catch {
    // Private browsing or quota: keep the in-memory count only.
  }
}

export function readListVisibleCount(
  storage: SessionStorageLike | null | undefined,
  key: string,
  pageSize: number,
): number {
  return readStoredPositiveInt(storage, key, pageSize, pageSize)
}

export function rememberListVisibleCount(
  storage: SessionStorageLike | null | undefined,
  key: string,
  count: number,
  pageSize: number,
): void {
  rememberStoredPositiveInt(storage, key, count, pageSize)
}

export function restoredVisibleCount(remembered: number, matching: number, pageSize: number): number {
  const floor = Math.max(0, pageSize)
  const safeRemembered = Number.isFinite(remembered) ? Math.max(floor, Math.floor(remembered)) : floor
  if (matching <= 0) return floor
  return Math.min(safeRemembered, matching)
}

export function clampListLoadedPage(page: number, maxPage = LIST_LOADED_PAGE_MAX): number {
  if (!Number.isFinite(page) || page < 1) return 1
  return Math.min(Math.floor(page), Math.max(1, maxPage))
}

export function readListLoadedPage(
  storage: SessionStorageLike | null | undefined,
  key: string,
): number {
  return clampListLoadedPage(readStoredPositiveInt(storage, key, 1, 1))
}

export function rememberListLoadedPage(
  storage: SessionStorageLike | null | undefined,
  key: string,
  page: number,
): void {
  rememberStoredPositiveInt(storage, key, clampListLoadedPage(page), 1)
}

export function listPagesToFetch(fromPage: number, toPage: number): number[] {
  const start = Math.max(1, Math.floor(fromPage) || 1)
  const end = clampListLoadedPage(toPage)
  if (end < start) return []
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
}

export function studioSetsListScope(input: {
  clientId?: number | null
  filter: string
  sort: string
  query: string
}): string {
  const params = new URLSearchParams()
  if (input.clientId != null) params.set('clientId', String(input.clientId))
  if (input.filter && input.filter !== 'all') params.set('filter', input.filter)
  if (input.sort && input.sort !== 'newest') params.set('sort', input.sort)
  const query = input.query.trim()
  if (query) params.set('q', query)
  return params.toString()
}

export function studioActivityListScope(filter: string): string {
  return filter && filter !== 'all' ? `filter=${filter}` : ''
}
