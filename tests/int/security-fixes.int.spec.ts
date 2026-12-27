import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { getPublicReceipt } from '../../src/lib/queries'
import { STARTUP_SCHEMA_STATEMENTS } from '../../src/lib/schema'
import { issueUserSession, revokeRequestSession } from '../../src/lib/session'
import { normalizePhoneToE164 } from '../../src/lib/phone'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('security and correctness regressions', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('stores an international number with spaces as the original country code', async () => {
    const stamp = String(Date.now()).slice(-8)
    const spaced = `+47 ${stamp.slice(0, 3)} ${stamp.slice(3, 5)} ${stamp.slice(5)}`
    const phone = normalizePhoneToE164(spaced)
    expect(phone).toBe(`+47${stamp}`)
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'International Client',
        email: `intl-${stamp}@example.com`,
        password: `intl-password-${stamp}`,
        role: 'client',
        phone: spaced,
        accountEnabled: true,
      },
    })
    expect(client.phone).toBe(phone)
  })

  it('rotates a receipt token when a set moves to another client', async () => {
    const stamp = Date.now()
    const clientA = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Receipt Client A',
        email: `receipt-a-${stamp}@example.com`,
        password: `receipt-a-password-${stamp}`,
        role: 'client',
        phone: `+1555${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })
    const clientB = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Receipt Client B',
        email: `receipt-b-${stamp}@example.com`,
        password: `receipt-b-password-${stamp}`,
        role: 'client',
        phone: `+1556${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })
    const created = await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: 'Reassigned receipt set',
        client: clientA.id,
        completedAt: new Date().toISOString(),
        priceCents: 7200,
      },
    })
    const oldToken = String(created.receiptShareToken)
    expect(await getPublicReceipt(oldToken)).toBeTruthy()

    const moved = await payload.update({
      collection: 'nail-sets',
      id: created.id,
      overrideAccess: true,
      data: { client: clientB.id, priceCents: 9100 },
    })
    expect(moved.receiptShareToken).toBeTruthy()
    expect(moved.receiptShareToken).not.toBe(oldToken)
    expect(await getPublicReceipt(oldToken)).toBeNull()
    expect(await getPublicReceipt(String(moved.receiptShareToken))).toMatchObject({ priceCents: 9100 })
  })

  it('keeps a blocked client disabled after startup schema statements run again', async () => {
    const stamp = Date.now()
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Blocked Client',
        email: `blocked-${stamp}@example.com`,
        password: `blocked-password-${stamp}`,
        role: 'client',
        phone: `+1557${String(stamp).slice(-7)}`,
        accountEnabled: true,
        inviteAcceptedAt: new Date().toISOString(),
      },
    })
    await payload.update({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
      data: { accountEnabled: false },
    })

    const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim() || ''
    const statements = STARTUP_SCHEMA_STATEMENTS.filter(
      (statement) => blobToken || !statement.includes('"_objectkey"'),
    )
    for (const statement of statements) {
      await payload.db.drizzle.execute(sql.raw(statement))
    }

    const refreshed = await payload.findByID({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
    })
    expect(refreshed.accountEnabled).toBe(false)
  })

  it('invalidates a copied session token after the current session is revoked', async () => {
    const stamp = Date.now()
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Session Client',
        email: `session-${stamp}@example.com`,
        password: `session-password-${stamp}`,
        role: 'client',
        phone: `+1558${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })
    const session = await issueUserSession(payload, client)
    const headers = new Headers({ cookie: `payload-token=${session.token}` })
    const before = await payload.auth({ headers })
    expect(before.user?.id).toBe(client.id)

    await revokeRequestSession(payload, headers)
    const after = await payload.auth({ headers })
    expect(after.user).toBeNull()
  })
})
