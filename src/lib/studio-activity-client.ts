import { notifyStudioActivitySeen } from './studio-activity-events'
import {
  applyStudioActivityItemSeen,
  applyStudioActivitySeen,
  type StudioActivityPage,
} from './studio-activity-feed'

type SeenResponse = {
  lastActivitySeenAt?: string | null
  unreadCount?: number
  seenActivityIds?: string[]
  error?: string
}

export async function postStudioActivitySeen(itemId?: string): Promise<SeenResponse & { ok: boolean }> {
  const response = await fetch('/api/studio/activity/seen', {
    method: 'POST',
    headers: itemId ? { 'Content-Type': 'application/json' } : undefined,
    body: itemId ? JSON.stringify({ itemId }) : undefined,
    keepalive: Boolean(itemId),
  })
  const body = (await response.json().catch(() => ({}))) as SeenResponse
  return { ...body, ok: response.ok }
}

export function markStudioActivityItemLocally(
  page: StudioActivityPage,
  itemId: string,
): StudioActivityPage {
  const next = applyStudioActivityItemSeen(page, itemId)
  notifyStudioActivitySeen({
    lastActivitySeenAt: next.lastActivitySeenAt,
    unreadCount: next.unreadCount,
  })
  return next
}

export function markStudioActivityAllLocally(
  page: StudioActivityPage,
  lastActivitySeenAt: string,
): StudioActivityPage {
  const next = applyStudioActivitySeen(page, lastActivitySeenAt)
  notifyStudioActivitySeen({
    lastActivitySeenAt,
    unreadCount: 0,
  })
  return next
}
