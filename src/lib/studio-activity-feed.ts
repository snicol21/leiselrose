import type { StudioActivityItem, StudioActivityKind } from './studio-activity'

export const STUDIO_ACTIVITY_FILTERS = ['all', 'clients', 'appointments', 'invites'] as const
export type StudioActivityFilter = (typeof STUDIO_ACTIVITY_FILTERS)[number]

export const STUDIO_ACTIVITY_PAGE_SIZE = 20
export const STUDIO_ACTIVITY_DASHBOARD_LIMIT = 5
export const STUDIO_ACTIVITY_MAX_LIMIT = 50
export const STUDIO_ACTIVITY_NULL_SEEN_DAYS = 7

const FILTER_KINDS: Record<Exclude<StudioActivityFilter, 'all'>, StudioActivityKind[]> = {
  clients: ['client_added', 'client_signed_in'],
  appointments: ['appointment_scheduled', 'appointment_completed', 'reminder_sent'],
  invites: ['invite_sent'],
}

export type StudioActivityFeedItem = StudioActivityItem & {
  unread: boolean
}

export type StudioActivityQuery = {
  filter: StudioActivityFilter
  page: number
  limit: number
}

export type StudioActivityPage = {
  items: StudioActivityFeedItem[]
  total: number
  page: number
  limit: number
  hasMore: boolean
  unreadCount: number
  lastActivitySeenAt: string | null
}

export function isStudioActivityFilter(value: unknown): value is StudioActivityFilter {
  return STUDIO_ACTIVITY_FILTERS.includes(value as StudioActivityFilter)
}

function parsePositiveInt(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  if (!Number.isFinite(parsed) || parsed < 1) return fallback
  return Math.floor(parsed)
}

export function parseStudioActivityQuery(input: {
  filter?: unknown
  page?: unknown
  limit?: unknown
}): StudioActivityQuery {
  const filter = isStudioActivityFilter(input.filter) ? input.filter : 'all'
  const page = parsePositiveInt(input.page, 1)
  const rawLimit = parsePositiveInt(input.limit, STUDIO_ACTIVITY_PAGE_SIZE)
  const limit = Math.min(rawLimit, STUDIO_ACTIVITY_MAX_LIMIT)
  return { filter, page, limit }
}

export function filterStudioActivity(
  items: StudioActivityItem[],
  filter: StudioActivityFilter,
): StudioActivityItem[] {
  if (filter === 'all') return items
  const kinds = new Set(FILTER_KINDS[filter])
  return items.filter((item) => kinds.has(item.kind))
}

export function activitySeenCutoff(
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
): Date {
  if (lastActivitySeenAt) {
    const parsed = new Date(lastActivitySeenAt)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return new Date(now.getTime() - STUDIO_ACTIVITY_NULL_SEEN_DAYS * 24 * 60 * 60 * 1000)
}

export function isStudioActivityUnread(
  at: string,
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
): boolean {
  const time = new Date(at).getTime()
  if (Number.isNaN(time)) return false
  return time > activitySeenCutoff(lastActivitySeenAt, now).getTime()
}

export function countUnreadStudioActivity(
  items: StudioActivityItem[],
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
): number {
  return items.filter((item) => isStudioActivityUnread(item.at, lastActivitySeenAt, now)).length
}

export function annotateStudioActivity(
  items: StudioActivityItem[],
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
): StudioActivityFeedItem[] {
  return items.map((item) => ({
    ...item,
    unread: isStudioActivityUnread(item.at, lastActivitySeenAt, now),
  }))
}

export function paginateStudioActivity(
  items: StudioActivityItem[],
  query: StudioActivityQuery,
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
): StudioActivityPage {
  const filtered = filterStudioActivity(items, query.filter)
  const start = (query.page - 1) * query.limit
  const pageItems = filtered.slice(start, start + query.limit)
  return {
    items: annotateStudioActivity(pageItems, lastActivitySeenAt, now),
    total: filtered.length,
    page: query.page,
    limit: query.limit,
    hasMore: start + pageItems.length < filtered.length,
    unreadCount: countUnreadStudioActivity(items, lastActivitySeenAt, now),
    lastActivitySeenAt: lastActivitySeenAt || null,
  }
}

export function nextLastActivitySeenAt(now: Date = new Date()): string {
  return now.toISOString()
}

export function applyStudioActivitySeen(
  page: StudioActivityPage,
  lastActivitySeenAt: string,
): StudioActivityPage {
  return {
    ...page,
    items: page.items.map((item) => ({ ...item, unread: false })),
    unreadCount: 0,
    lastActivitySeenAt,
  }
}
