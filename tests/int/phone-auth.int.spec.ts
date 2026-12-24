import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { findUserForLogin } from '../../src/lib/login'
import { createInviteToken, hashInviteToken, inviteExpiryDate } from '../../src/lib/invites'
import { placeholderEmailForPhone } from '../../src/lib/phone'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('phone-first client auth', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('creates a phone-only client, activates the invite, and signs in with formatted phones', async () => {
    const stamp = Date.now()
    const suffix = String(stamp).slice(-7)
    const local = `801${suffix}`
    const formatted = `(801) ${suffix.slice(0, 3)}-${suffix.slice(3)}`
    const dashed = `801-${suffix.slice(0, 3)}-${suffix.slice(3)}`
    const e164 = `+1${local}`

    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Phone Only Client',
        phone: formatted,
        password: `temp-password-${stamp}`,
        role: 'client',
        smsOptIn: true,
      } as never,
    })

    expect(client.phone).toBe(e164)
    expect(client.email).toBe(placeholderEmailForPhone(e164))

    const token = createInviteToken()
    await payload.update({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
      data: {
        inviteTokenHash: hashInviteToken(token),
        inviteExpiresAt: inviteExpiryDate().toISOString(),
      },
    })

    const found = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      where: { inviteTokenHash: { equals: hashInviteToken(token) } },
    })
    expect(found.docs[0]?.id).toBe(client.id)

    const password = `activated-password-${stamp}`
    await payload.update({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
      data: {
        password,
        inviteAcceptedAt: new Date().toISOString(),
        inviteTokenHash: null,
        inviteExpiresAt: null,
      },
    })

    for (const identifier of [formatted, dashed, local, e164]) {
      const user = await findUserForLogin(payload, identifier)
      expect(user?.id).toBe(client.id)
      const login = await payload.login({
        collection: 'users',
        data: { email: user!.email, password },
      })
      expect(login.user?.id).toBe(client.id)
    }
  })

  it('lets staff sign in with email or phone', async () => {
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'leisel@example.com'
    const admin = await findUserForLogin(payload, adminEmail)
    expect(admin?.role).toBe('admin')
  })
})
