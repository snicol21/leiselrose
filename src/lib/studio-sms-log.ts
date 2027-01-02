const STUDIO_SMS_PAGE_SIZE = 20
const STUDIO_SMS_MAX_LIMIT = 50
const STUDIO_SMS_PATH = '/studio/sms'

const STUDIO_SMS_KINDS = ['reminder', 'receipt', 'invite', 'login', 'referral'] as const
const STUDIO_SMS_STATUSES = ['sent', 'dry_run', 'failed', 'skipped_opt_out'] as const

export type StudioSmsKind = (typeof STUDIO_SMS_KINDS)[number]
type StudioSmsStatus = (typeof STUDIO_SMS_STATUSES)[number]

export const STUDIO_SMS_KIND_FILTERS = [
  'all',
  'invite',
  'login',
  'reminder',
  'receipt',
  'referral',
] as const

export type StudioSmsKindFilter = (typeof STUDIO_SMS_KIND_FILTERS)[number]

export type StudioSmsLogQuery = {
  page: number
  limit: number
  kind: StudioSmsKind | null
  status: StudioSmsStatus | null
  q: string
  id: number | null
}

export type StudioSmsLogPageMeta = {
  total: number
  page: number
  limit: number
  totalPages: number
  from: number
  to: number
  hasPrev: boolean
  hasNext: boolean
}

export type SearchParamValue = string | string[] | undefined

export function firstSearchParam(value: SearchParamValue): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}

function parsePositiveInt(value: unknown, fallback: number): number {
  const raw = Array.isArray(value) ? value[0] : value
  const parsed = typeof raw === 'number' ? raw : Number.parseInt(String(raw ?? ''), 10)
  if (!Number.isFinite(parsed) || parsed < 1) return fallback
  return Math.floor(parsed)
}

function isStudioSmsKind(value: unknown): value is StudioSmsKind {
  return STUDIO_SMS_KINDS.includes(value as StudioSmsKind)
}

function isStudioSmsStatus(value: unknown): value is StudioSmsStatus {
  return STUDIO_SMS_STATUSES.includes(value as StudioSmsStatus)
}

function parseOptionalPositiveInt(value: unknown): number | null {
  const raw = Array.isArray(value) ? value[0] : value
  if (raw == null || raw === '') return null
  const parsed = typeof raw === 'number' ? raw : Number.parseInt(String(raw), 10)
  if (!Number.isFinite(parsed) || parsed < 1) return null
  return Math.floor(parsed)
}

export function parseStudioSmsLogQuery(input: {
  page?: unknown
  limit?: unknown
  kind?: unknown
  status?: unknown
  q?: unknown
  id?: unknown
}): StudioSmsLogQuery {
  const page = parsePositiveInt(input.page, 1)
  const rawLimit = parsePositiveInt(input.limit, STUDIO_SMS_PAGE_SIZE)
  const limit = Math.min(rawLimit, STUDIO_SMS_MAX_LIMIT)
  const kindRaw = firstSearchParam(input.kind as SearchParamValue) ?? input.kind
  const statusRaw = firstSearchParam(input.status as SearchParamValue) ?? input.status
  const qRaw = firstSearchParam(input.q as SearchParamValue) ?? input.q
  const q = typeof qRaw === 'string' ? qRaw.trim() : ''
  return {
    page,
    limit,
    kind: isStudioSmsKind(kindRaw) ? kindRaw : null,
    status: isStudioSmsStatus(statusRaw) ? statusRaw : null,
    q,
    id: parseOptionalPositiveInt(input.id),
  }
}

export function studioSmsTotalPages(total: number, limit: number): number {
  const safeTotal = Math.max(0, Math.floor(total) || 0)
  const safeLimit = Math.max(1, Math.floor(limit) || STUDIO_SMS_PAGE_SIZE)
  if (safeTotal === 0) return 1
  return Math.ceil(safeTotal / safeLimit)
}

export function clampStudioSmsPage(page: number, total: number, limit: number): number {
  const totalPages = studioSmsTotalPages(total, limit)
  const parsed = Number.isFinite(page) ? Math.floor(page) : 1
  if (parsed < 1) return 1
  return Math.min(parsed, totalPages)
}

export function studioSmsPageMeta(input: {
  total: number
  page: number
  limit: number
  itemCount?: number
}): StudioSmsLogPageMeta {
  const limit = Math.max(1, Math.floor(input.limit) || STUDIO_SMS_PAGE_SIZE)
  const total = Math.max(0, Math.floor(input.total) || 0)
  const page = clampStudioSmsPage(input.page, total, limit)
  const totalPages = studioSmsTotalPages(total, limit)
  const start = (page - 1) * limit
  const itemCount =
    typeof input.itemCount === 'number'
      ? Math.max(0, input.itemCount)
      : Math.max(0, Math.min(limit, total - start))
  const from = total === 0 || itemCount === 0 ? 0 : start + 1
  const to = total === 0 || itemCount === 0 ? 0 : start + itemCount
  return {
    total,
    page,
    limit,
    totalPages,
    from,
    to,
    hasPrev: page > 1,
    hasNext: page < totalPages && total > 0,
  }
}

export function paginateStudioSmsLog<T>(
  items: T[],
  query: Pick<StudioSmsLogQuery, 'page' | 'limit'>,
): { items: T[] } & StudioSmsLogPageMeta {
  const total = items.length
  const page = clampStudioSmsPage(query.page, total, query.limit)
  const start = (page - 1) * query.limit
  const pageItems = items.slice(start, start + query.limit)
  return {
    items: pageItems,
    ...studioSmsPageMeta({
      total,
      page,
      limit: query.limit,
      itemCount: pageItems.length,
    }),
  }
}

export function studioSmsFilterParams(
  query: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'> & { id?: number | null },
): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.kind) params.kind = query.kind
  if (query.status) params.status = query.status
  if (query.q) params.q = query.q
  if (query.id) params.id = String(query.id)
  return params
}

export function extrasFromSearchParams(
  params: Record<string, SearchParamValue>,
): Record<string, string> {
  const extras: Record<string, string> = {}
  for (const [key, value] of Object.entries(params)) {
    if (key === 'page' || key === 'limit') continue
    const first = firstSearchParam(value)?.trim()
    if (first) extras[key] = first
  }
  return extras
}

export function studioSmsLogHref(
  page: number,
  extras: Record<string, string | undefined> = {},
): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(extras)) {
    if (key === 'page' || key === 'limit') continue
    const trimmed = value?.trim()
    if (trimmed) params.set(key, trimmed)
  }
  if (page > 1) params.set('page', String(page))
  const qs = params.toString()
  return qs ? `${STUDIO_SMS_PATH}?${qs}` : STUDIO_SMS_PATH
}

export function studioSmsFilterHref(
  next: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'>,
): string {
  return studioSmsLogHref(1, studioSmsFilterParams(next))
}

export function studioSmsActiveKindFilter(kind: StudioSmsKind | null): StudioSmsKindFilter {
  return kind ?? 'all'
}

export function studioSmsKindFilterLabel(filter: StudioSmsKindFilter): string {
  switch (filter) {
    case 'all':
      return 'All'
    case 'invite':
      return 'Invites'
    case 'login':
      return 'Login codes'
    case 'reminder':
      return 'Reminders'
    case 'receipt':
      return 'Receipts'
    case 'referral':
      return 'Referrals'
  }
}

export function studioSmsKindFilterHref(
  filter: StudioSmsKindFilter,
  query: Pick<StudioSmsLogQuery, 'status' | 'q'> = { status: null, q: '' },
): string {
  return studioSmsFilterHref({
    kind: filter === 'all' ? null : filter,
    status: query.status,
    q: query.q,
  })
}

export function studioSmsHasActiveFilters(
  query: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'> & { id?: number | null },
): boolean {
  return Boolean(query.kind || query.status || query.q || query.id)
}

export function studioSmsPanelFilterCount(
  query: Pick<StudioSmsLogQuery, 'kind' | 'status'>,
): number {
  return Number(Boolean(query.kind)) + Number(Boolean(query.status))
}

export function needsCanonicalStudioSmsPage(rawPage: unknown, resolvedPage: number): boolean {
  if (rawPage == null || rawPage === '') return resolvedPage !== 1
  if (Array.isArray(rawPage)) return true
  if (resolvedPage <= 1) return true
  return String(rawPage) !== String(resolvedPage)
}

export function studioSmsShowingLabel(meta: Pick<StudioSmsLogPageMeta, 'from' | 'to' | 'total'>): string {
  if (!meta.total) return 'No texts yet'
  return `Showing ${meta.from}-${meta.to} of ${meta.total}`
}

export function studioSmsPageLabel(meta: Pick<StudioSmsLogPageMeta, 'page' | 'totalPages'>): string {
  return `Page ${meta.page} of ${meta.totalPages}`
}
