import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import {
  getStudioActivityPage,
  markStudioActivityItemSeen,
  markStudioActivitySeen,
} from '../../src/lib/studio-activity-query'
import type { User } from '../../src/payload-types'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('studio activity pagination and seen tracking', () => {
  let payload: Payload
  let admin: User

  beforeAll(async () => {
    payload = await getPayload({ config })
    const admins = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      where: { role: { equals: 'admin' } },
    })
    admin = admins.docs[0] as User
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('filters, paginates, counts unread items, and marks activity seen', async () => {
    const stamp = Date.now()
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: `Activity Client ${stamp}`,
        email: `activity-${stamp}@example.com`,
        password: `activity-password-${stamp}`,
        role: 'client',
        phone: `+1555${String(stamp).slice(-7)}`,
        welcomeSentAt: new Date().toISOString(),
      },
    })

    await payload.update({
      collection: 'users',
      id: admin.id,
      overrideAccess: true,
      data: { lastActivitySeenAt: null, seenActivityIds: [] },
    })

    const firstPage = await getStudioActivityPage({
      payloadClient: payload,
      userId: admin.id,
      filter: 'all',
      page: 1,
      limit: 2,
    })
    expect(firstPage.page).toBe(1)
    expect(firstPage.limit).toBe(2)
    expect(firstPage.items.length).toBeLessThanOrEqual(2)
    expect(firstPage.total).toBeGreaterThan(0)
    expect(firstPage.hasMore).toBe(firstPage.total > firstPage.items.length)
    expect(firstPage.unreadCount).toBeGreaterThan(0)
    expect(firstPage.lastActivitySeenAt).toBeNull()

    const invites = await getStudioActivityPage({
      payloadClient: payload,
      userId: admin.id,
      filter: 'invites',
      page: 1,
      limit: 20,
    })
    expect(invites.items.every((row) => row.kind === 'invite_sent')).toBe(true)
    expect(invites.items.some((row) => row.title.includes(client.displayName))).toBe(true)

    const clients = await getStudioActivityPage({
      payloadClient: payload,
      userId: admin.id,
      filter: 'clients',
      page: 1,
      limit: 20,
    })
    expect(clients.items.every((row) => row.kind === 'client_added' || row.kind === 'client_signed_in')).toBe(
      true,
    )

    const unreadBeforeItem = firstPage.unreadCount
    const unreadItem = firstPage.items.find((row) => row.unread)
    expect(unreadItem).toBeTruthy()
    if (!unreadItem) throw new Error('Expected an unread activity item')
    const itemSeen = await markStudioActivityItemSeen(payload, admin.id, unreadItem.id)
    expect(itemSeen.seenActivityIds).toContain(unreadItem.id)
    expect(itemSeen.unreadCount).toBe(unreadBeforeItem - 1)

    const afterItem = await getStudioActivityPage({
      payloadClient: payload,
      userId: admin.id,
      filter: 'all',
      page: 1,
      limit: 20,
    })
    expect(afterItem.items.find((row) => row.id === unreadItem.id)?.unread).toBe(false)
    expect(afterItem.unreadCount).toBe(unreadBeforeItem - 1)
    expect(afterItem.items.some((row) => row.unread)).toBe(unreadBeforeItem > 1)

    const seen = await markStudioActivitySeen(payload, admin.id)
    expect(seen.lastActivitySeenAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(seen.seenActivityIds).toEqual([])
    expect(seen.unreadCount).toBe(0)

    const after = await getStudioActivityPage({
      payloadClient: payload,
      userId: admin.id,
      filter: 'all',
      page: 1,
      limit: 20,
    })
    expect(after.lastActivitySeenAt).toBe(seen.lastActivitySeenAt)
    expect(after.unreadCount).toBe(0)
    expect(after.items.every((row) => row.unread === false)).toBe(true)

    const adminAfter = (await payload.findByID({
      collection: 'users',
      id: admin.id,
      overrideAccess: true,
    })) as User
    expect(adminAfter.seenActivityIds || []).toEqual([])
  })
})
