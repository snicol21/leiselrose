import type { StudioActivityItem, StudioActivityKind } from './studio-activity'

export const STUDIO_ACTIVITY_FILTERS = ['all', 'clients', 'appointments', 'invites'] as const
export type StudioActivityFilter = (typeof STUDIO_ACTIVITY_FILTERS)[number]

export const STUDIO_ACTIVITY_PAGE_SIZE = 20
export const STUDIO_ACTIVITY_DASHBOARD_LIMIT = 5
export const STUDIO_ACTIVITY_SEEN_ID_LIMIT = 200
const STUDIO_ACTIVITY_MAX_LIMIT = 50
const STUDIO_ACTIVITY_NULL_SEEN_DAYS = 7
const STUDIO_ACTIVITY_ITEM_ID_MAX = 120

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

function isStudioActivityFilter(value: unknown): value is StudioActivityFilter {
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

function activitySeenCutoff(
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
): Date {
  if (lastActivitySeenAt) {
    const parsed = new Date(lastActivitySeenAt)
    if (!Number.isNaN(parsed.getTime())) return parsed
  }
  return new Date(now.getTime() - STUDIO_ACTIVITY_NULL_SEEN_DAYS * 24 * 60 * 60 * 1000)
}

export function parseStudioActivityItemId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const itemId = value.trim()
  if (!itemId || itemId.length > STUDIO_ACTIVITY_ITEM_ID_MAX) return null
  return itemId
}

export function normalizeSeenActivityIds(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const ids: string[] = []
  for (const entry of value) {
    const itemId = parseStudioActivityItemId(entry)
    if (!itemId || seen.has(itemId)) continue
    seen.add(itemId)
    ids.push(itemId)
  }
  return ids.slice(-STUDIO_ACTIVITY_SEEN_ID_LIMIT)
}

export function addSeenActivityId(value: unknown, itemId: string): string[] {
  const parsed = parseStudioActivityItemId(itemId)
  if (!parsed) return normalizeSeenActivityIds(value)
  const next = normalizeSeenActivityIds(value).filter((id) => id !== parsed)
  next.push(parsed)
  return next.slice(-STUDIO_ACTIVITY_SEEN_ID_LIMIT)
}

function seenActivityIdSet(seenActivityIds: Iterable<string> | null | undefined): Set<string> {
  return new Set(normalizeSeenActivityIds(seenActivityIds ? [...seenActivityIds] : []))
}

export function isStudioActivityUnread(
  at: string,
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
  itemId?: string,
  seenActivityIds?: Iterable<string> | null,
): boolean {
  const time = new Date(at).getTime()
  if (Number.isNaN(time)) return false
  if (time <= activitySeenCutoff(lastActivitySeenAt, now).getTime()) return false
  if (itemId && seenActivityIdSet(seenActivityIds).has(itemId)) return false
  return true
}

export function countUnreadStudioActivity(
  items: StudioActivityItem[],
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
  seenActivityIds?: Iterable<string> | null,
): number {
  return items.filter((item) =>
    isStudioActivityUnread(item.at, lastActivitySeenAt, now, item.id, seenActivityIds),
  ).length
}

function annotateStudioActivity(
  items: StudioActivityItem[],
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
  seenActivityIds?: Iterable<string> | null,
): StudioActivityFeedItem[] {
  return items.map((item) => ({
    ...item,
    unread: isStudioActivityUnread(item.at, lastActivitySeenAt, now, item.id, seenActivityIds),
  }))
}

export function paginateStudioActivity(
  items: StudioActivityItem[],
  query: StudioActivityQuery,
  lastActivitySeenAt: string | null | undefined,
  now: Date = new Date(),
  seenActivityIds?: Iterable<string> | null,
): StudioActivityPage {
  const filtered = filterStudioActivity(items, query.filter)
  const start = (query.page - 1) * query.limit
  const pageItems = filtered.slice(start, start + query.limit)
  return {
    items: annotateStudioActivity(pageItems, lastActivitySeenAt, now, seenActivityIds),
    total: filtered.length,
    page: query.page,
    limit: query.limit,
    hasMore: start + pageItems.length < filtered.length,
    unreadCount: countUnreadStudioActivity(items, lastActivitySeenAt, now, seenActivityIds),
    lastActivitySeenAt: lastActivitySeenAt || null,
  }
}

function nextLastActivitySeenAt(now: Date = new Date()): string {
  return now.toISOString()
}

export function studioActivityMarkAllData(now: Date = new Date()): {
  lastActivitySeenAt: string
  seenActivityIds: string[]
} {
  return {
    lastActivitySeenAt: nextLastActivitySeenAt(now),
    seenActivityIds: [],
  }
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

export function applyStudioActivityItemSeen(
  page: StudioActivityPage,
  itemId: string,
): StudioActivityPage {
  const target = page.items.find((item) => item.id === itemId)
  const wasUnread = Boolean(target?.unread)
  return {
    ...page,
    items: page.items.map((item) => (item.id === itemId ? { ...item, unread: false } : item)),
    unreadCount: wasUnread ? Math.max(0, page.unreadCount - 1) : page.unreadCount,
  }
}
