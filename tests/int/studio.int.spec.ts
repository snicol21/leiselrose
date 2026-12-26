import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import sharp from 'sharp'
import config from '../../src/payload.config'
import { getPublicLookbook, getPublicReceipt, getPublicShareSet } from '../../src/lib/queries'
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
    const stamp = Date.now()
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Privacy Test Client',
        email: `privacy-test-${stamp}@example.com`,
        password: `privacy-test-password-${stamp}`,
        role: 'client',
        phone: `+1555${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })
    const png = await sharp({
      create: { width: 32, height: 32, channels: 3, background: '#f4b2a1' },
    })
      .png()
      .toBuffer()
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: 'Privacy test nail set' },
      file: {
        data: png,
        mimetype: 'image/png',
        name: `privacy-test-${stamp}.png`,
        size: png.length,
      },
    })
    const created = await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: 'Privacy Fixture Set',
        client: client.id,
        photos: [media.id],
        completedAt: new Date().toISOString(),
        priceCents: 6500,
        tipCents: 1000,
        featuredInLookbook: true,
        notes: 'Private studio note',
      },
    })

    try {
      const sets = await getPublicLookbook()
      expect(sets.length).toBeGreaterThan(0)
      expect(findPiiLeaks(sets)).toEqual([])
      const serialized = JSON.stringify(sets)
      expect(serialized).not.toMatch(/@example\.com/)
      expect(serialized).not.toMatch(/\+1555/)
      expect(serialized).not.toMatch(/Privacy Test Client|Avery Lane|Jordan Miles|Riley Chen/)
      expect(serialized).not.toMatch(/Private studio note|tipCents|priceCents/)

      const token = created.receiptShareToken
      expect(token).toBeTruthy()
      const receipt = await getPublicReceipt(String(token))
      expect(receipt).toBeTruthy()
      expect(findPiiLeaks(receipt)).toEqual([])
      expect(JSON.stringify(receipt)).not.toMatch(/@example\.com|\+1555|Private studio note|tipCents/)

      const share = await getPublicShareSet(String(created.id))
      expect(share).toBeTruthy()
      expect(findPiiLeaks(share)).toEqual([])
      const shareSerialized = JSON.stringify(share)
      expect(shareSerialized).not.toMatch(/@example\.com|\+1555/)
      expect(shareSerialized).not.toMatch(/Privacy Test Client|Avery Lane|Jordan Miles|Riley Chen/)
      expect(shareSerialized).not.toMatch(/priceCents|tipCents|paymentNotes|6500|\$65/)
      expect(shareSerialized).not.toMatch(/Private studio note|Demo studio note|Private payment note|Charged \$65/)
    } finally {
      await payload.delete({ collection: 'nail-sets', id: created.id, overrideAccess: true })
      await payload.delete({ collection: 'media', id: media.id, overrideAccess: true })
      await payload.delete({ collection: 'users', id: client.id, overrideAccess: true })
    }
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

  it('lets staff update a set and keeps each client limited to their own history', async () => {
    const stamp = Date.now()
    const clientA = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'History Client A',
        email: `history-a-${stamp}@example.com`,
        password: `history-a-password-${stamp}`,
        role: 'client',
        phone: `+1555${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })
    const clientB = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'History Client B',
        email: `history-b-${stamp}@example.com`,
        password: `history-b-password-${stamp}`,
        role: 'client',
        phone: `+1556${String(stamp).slice(-7)}`,
        accountEnabled: true,
      },
    })
    const setA = await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: 'Client A set',
        client: clientA.id,
        completedAt: new Date().toISOString(),
        priceCents: 5000,
        notes: 'Private note A',
      },
    })
    const setB = await payload.create({
      collection: 'nail-sets',
      overrideAccess: true,
      data: {
        title: 'Client B set',
        client: clientB.id,
        completedAt: new Date().toISOString(),
        priceCents: 7000,
        notes: 'Private note B',
      },
    })

    const updated = await payload.update({
      collection: 'nail-sets',
      id: setA.id,
      overrideAccess: true,
      data: {
        title: 'Client A set edited',
        priceCents: 6500,
        tipCents: 1000,
        featuredInLookbook: false,
      },
    })
    expect(updated.title).toBe('Client A set edited')
    expect(updated.priceCents).toBe(6500)
    expect(updated.tipCents).toBe(1000)

    const ownHistory = await payload.find({
      collection: 'nail-sets',
      overrideAccess: false,
      user: clientA,
    })
    expect(ownHistory.docs.every((doc) => doc.id !== setB.id)).toBe(true)
    expect(ownHistory.docs.some((doc) => doc.id === setA.id)).toBe(true)
    expect(JSON.stringify(ownHistory.docs)).not.toMatch(/Private note B|History Client B/)

    await payload.delete({ collection: 'nail-sets', id: setA.id, overrideAccess: true })
    await payload.delete({ collection: 'nail-sets', id: setB.id, overrideAccess: true })
    await payload.delete({ collection: 'users', id: clientA.id, overrideAccess: true })
    await payload.delete({ collection: 'users', id: clientB.id, overrideAccess: true })
  })
})
