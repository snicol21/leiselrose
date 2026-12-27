import { describe, expect, it } from 'vitest'
import type { StudioActivityItem } from '../../src/lib/studio-activity'
import {
  addSeenActivityId,
  applyStudioActivityItemSeen,
  applyStudioActivitySeen,
  countUnreadStudioActivity,
  filterStudioActivity,
  isStudioActivityUnread,
  normalizeSeenActivityIds,
  paginateStudioActivity,
  parseStudioActivityQuery,
  STUDIO_ACTIVITY_SEEN_ID_LIMIT,
  studioActivityMarkAllData,
} from '../../src/lib/studio-activity-feed'

function item(
  id: string,
  kind: StudioActivityItem['kind'],
  at: string,
): StudioActivityItem {
  return { id, kind, title: id, detail: kind, at }
}

const SAMPLE: StudioActivityItem[] = [
  item('invite-1', 'invite_sent', '2026-12-24T18:00:00.000Z'),
  item('client-1', 'client_added', '2026-12-24T16:00:00.000Z'),
  item('appt-1', 'appointment_scheduled', '2026-12-23T16:00:00.000Z'),
  item('signin-1', 'client_signed_in', '2026-12-22T16:00:00.000Z'),
  item('remind-1', 'reminder_sent', '2026-12-21T16:00:00.000Z'),
  item('set-1', 'set_saved', '2026-12-20T16:00:00.000Z'),
  item('appt-2', 'appointment_completed', '2026-12-10T16:00:00.000Z'),
]

describe('studio activity filtering and pagination', () => {
  it('parses filter, page, and limit with safe defaults', () => {
    expect(parseStudioActivityQuery({})).toEqual({ filter: 'all', page: 1, limit: 20 })
    expect(parseStudioActivityQuery({ filter: 'clients', page: '2', limit: '5' })).toEqual({
      filter: 'clients',
      page: 2,
      limit: 5,
    })
    expect(parseStudioActivityQuery({ filter: 'nope', page: '0', limit: '999' })).toEqual({
      filter: 'all',
      page: 1,
      limit: 50,
    })
  })

  it('filters activity into clients, appointments, and invites', () => {
    expect(filterStudioActivity(SAMPLE, 'all')).toHaveLength(7)
    expect(filterStudioActivity(SAMPLE, 'clients').map((row) => row.id)).toEqual(['client-1', 'signin-1'])
    expect(filterStudioActivity(SAMPLE, 'appointments').map((row) => row.id)).toEqual([
      'appt-1',
      'remind-1',
      'appt-2',
    ])
    expect(filterStudioActivity(SAMPLE, 'invites').map((row) => row.id)).toEqual(['invite-1'])
  })

  it('paginates with hasMore, page, and limit', () => {
    const first = paginateStudioActivity(
      SAMPLE,
      { filter: 'all', page: 1, limit: 3 },
      '2026-12-01T00:00:00.000Z',
      new Date('2026-12-25T00:00:00.000Z'),
    )
    expect(first.items.map((row) => row.id)).toEqual(['invite-1', 'client-1', 'appt-1'])
    expect(first.total).toBe(7)
    expect(first.page).toBe(1)
    expect(first.limit).toBe(3)
    expect(first.hasMore).toBe(true)

    const last = paginateStudioActivity(
      SAMPLE,
      { filter: 'all', page: 3, limit: 3 },
      '2026-12-01T00:00:00.000Z',
      new Date('2026-12-25T00:00:00.000Z'),
    )
    expect(last.items.map((row) => row.id)).toEqual(['appt-2'])
    expect(last.hasMore).toBe(false)
    expect(last.page).toBe(3)
  })

  it('counts unread items against lastActivitySeenAt and a 7 day fallback', () => {
    const now = new Date('2026-12-25T18:00:00.000Z')
    expect(countUnreadStudioActivity(SAMPLE, '2026-12-23T00:00:00.000Z', now)).toBe(3)
    expect(isStudioActivityUnread('2026-12-24T18:00:00.000Z', '2026-12-24T18:00:00.000Z', now)).toBe(false)
    expect(countUnreadStudioActivity(SAMPLE, null, now)).toBe(6)
    expect(isStudioActivityUnread('2026-12-10T16:00:00.000Z', null, now)).toBe(false)
  })

  it('clears unread state when activity is marked seen', () => {
    const page = paginateStudioActivity(
      SAMPLE,
      { filter: 'all', page: 1, limit: 20 },
      null,
      new Date('2026-12-25T18:00:00.000Z'),
    )
    expect(page.unreadCount).toBe(6)
    expect(page.items.some((row) => row.unread)).toBe(true)

    const seen = applyStudioActivitySeen(page, '2026-12-25T18:05:00.000Z')
    expect(seen.unreadCount).toBe(0)
    expect(seen.lastActivitySeenAt).toBe('2026-12-25T18:05:00.000Z')
    expect(seen.items.every((row) => row.unread === false)).toBe(true)
  })

  it('treats an item as unread only when it is newer than lastActivitySeenAt and not in seenActivityIds', () => {
    const now = new Date('2026-12-25T18:00:00.000Z')
    const seenAt = '2026-12-23T00:00:00.000Z'
    expect(countUnreadStudioActivity(SAMPLE, seenAt, now)).toBe(3)
    expect(countUnreadStudioActivity(SAMPLE, seenAt, now, ['invite-1'])).toBe(2)
    expect(isStudioActivityUnread('2026-12-24T18:00:00.000Z', seenAt, now, 'invite-1', ['invite-1'])).toBe(
      false,
    )
    expect(isStudioActivityUnread('2026-12-24T16:00:00.000Z', seenAt, now, 'client-1', ['invite-1'])).toBe(
      true,
    )

    const page = paginateStudioActivity(
      SAMPLE,
      { filter: 'all', page: 1, limit: 20 },
      seenAt,
      now,
      ['invite-1'],
    )
    expect(page.unreadCount).toBe(2)
    expect(page.items.find((row) => row.id === 'invite-1')?.unread).toBe(false)
    expect(page.items.find((row) => row.id === 'client-1')?.unread).toBe(true)
  })

  it('marks one activity item read without clearing the rest', () => {
    const page = paginateStudioActivity(
      SAMPLE,
      { filter: 'all', page: 1, limit: 20 },
      '2026-12-23T00:00:00.000Z',
      new Date('2026-12-25T18:00:00.000Z'),
    )
    expect(page.unreadCount).toBe(3)
    const next = applyStudioActivityItemSeen(page, 'invite-1')
    expect(next.unreadCount).toBe(2)
    expect(next.items.find((row) => row.id === 'invite-1')?.unread).toBe(false)
    expect(next.items.find((row) => row.id === 'client-1')?.unread).toBe(true)
    expect(applyStudioActivityItemSeen(next, 'invite-1').unreadCount).toBe(2)
  })

  it('dedupes and caps seen activity IDs to the most recent 200', () => {
    expect(normalizeSeenActivityIds(['invite-1', 'invite-1', ' client-1 ', 12, ''])).toEqual([
      'invite-1',
      'client-1',
    ])
    expect(addSeenActivityId(['invite-1', 'client-1'], 'invite-1')).toEqual(['client-1', 'invite-1'])

    const filled = Array.from({ length: STUDIO_ACTIVITY_SEEN_ID_LIMIT }, (_, index) => `item-${index}`)
    const pruned = addSeenActivityId(filled, 'item-new')
    expect(pruned).toHaveLength(STUDIO_ACTIVITY_SEEN_ID_LIMIT)
    expect(pruned[0]).toBe('item-1')
    expect(pruned.at(-1)).toBe('item-new')
    expect(pruned.includes('item-0')).toBe(false)
  })

  it('clears lastActivitySeenAt high-water mark data and seenActivityIds together', () => {
    const data = studioActivityMarkAllData(new Date('2026-12-25T18:05:00.000Z'))
    expect(data.lastActivitySeenAt).toBe('2026-12-25T18:05:00.000Z')
    expect(data.seenActivityIds).toEqual([])
  })
})
