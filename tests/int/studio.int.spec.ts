import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { getPublicLookbook, getPublicReceipt } from '../../src/lib/queries'
import { findPiiLeaks } from '../../src/lib/privacy'
import { sendStudioSms, optOutPhone } from '../../src/lib/sms'
import { isStopMessage } from '../../src/lib/sms-templates'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('invite-only access, privacy, and SMS logging', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('does not allow public user listing', async () => {
    await expect(
      payload.find({
        collection: 'users',
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('keeps public lookbook and receipt payloads free of client PII', async () => {
    const sets = await getPublicLookbook()
    expect(sets.length).toBeGreaterThan(0)
    expect(findPiiLeaks(sets)).toEqual([])
    const serialized = JSON.stringify(sets)
    expect(serialized).not.toMatch(/@example\.com/)
    expect(serialized).not.toMatch(/\+1555/)
    expect(serialized).not.toMatch(/Avery Lane|Jordan Miles|Riley Chen/)

    const featured = await payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      limit: 1,
      where: { featuredInLookbook: { equals: true } },
    })
    const token = featured.docs[0]?.receiptShareToken
    expect(token).toBeTruthy()
    const receipt = await getPublicReceipt(String(token))
    expect(receipt).toBeTruthy()
    expect(findPiiLeaks(receipt)).toEqual([])
    expect(JSON.stringify(receipt)).not.toMatch(/@example\.com|\+1555/)
  })

  it('logs dry-run SMS, enforces opt-out, and handles STOP', async () => {
    const stamp = Date.now()
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'SMS Test Client',
        email: `sms-test-${stamp}@example.com`,
        password: `sms-test-password-${stamp}`,
        role: 'client',
        phone: `+1555${String(stamp).slice(-7)}`,
        smsOptIn: true,
      },
    })

    const dry = await sendStudioSms({
      payload,
      client,
      kind: 'reminder',
      body: 'Dry-run reminder from tests',
    })
    expect(dry.status).toBe('dry_run')

    await payload.update({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
      data: { smsOptIn: false, smsOptedOutAt: new Date().toISOString() },
    })
    const skipped = await sendStudioSms({
      payload,
      client: { ...client, smsOptIn: false, smsOptedOutAt: new Date().toISOString() },
      kind: 'receipt',
      body: 'Should skip',
    })
    expect(skipped.status).toBe('skipped_opt_out')

    expect(isStopMessage('STOP')).toBe(true)
    const updated = await optOutPhone(payload, client.phone || '')
    expect(updated).toBeGreaterThan(0)

    const logs = await payload.find({
      collection: 'sms-messages',
      overrideAccess: true,
      where: { client: { equals: client.id } },
    })
    expect(logs.docs.some((row) => row.status === 'dry_run')).toBe(true)
    expect(logs.docs.some((row) => row.status === 'skipped_opt_out')).toBe(true)

    await payload.update({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
      data: { smsOptIn: true, smsOptedOutAt: null },
    })
  })

  it('allows unassigned photo-less sets and keeps them out of the public lookbook', async () => {
    const created = await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: 'Paid visit without a photo',
        completedAt: new Date().toISOString(),
        priceCents: 5500,
        featuredInLookbook: true,
      },
    })
    expect(created.client).toBeFalsy()
    expect(created.photos || []).toEqual([])

    const lookbook = await getPublicLookbook()
    expect(lookbook.some((set) => set.id === String(created.id))).toBe(false)

    await payload.delete({
      collection: 'nail-sets',
      id: created.id,
      overrideAccess: true,
    })
  })
})
