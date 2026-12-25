import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import {
  getStudioActivityPage,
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
      data: { lastActivitySeenAt: null },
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

    const seenAt = await markStudioActivitySeen(payload, admin.id)
    expect(seenAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)

    const after = await getStudioActivityPage({
      payloadClient: payload,
      userId: admin.id,
      filter: 'all',
      page: 1,
      limit: 20,
    })
    expect(after.lastActivitySeenAt).toBe(seenAt)
    expect(after.unreadCount).toBe(0)
    expect(after.items.every((row) => row.unread === false)).toBe(true)
  })
})
