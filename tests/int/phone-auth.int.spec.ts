import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { findUserForLogin } from '../../src/lib/login'
import { placeholderEmailForPhone } from '../../src/lib/phone'
import {
  getDryRunLoginCode,
  requestLoginCode,
  verifyLoginCode,
} from '../../src/lib/otp'
import { issueUserSession } from '../../src/lib/session'
import { SESSION_MAX_AGE_SECONDS } from '../../src/lib/constants'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('passwordless client auth', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('creates a phone-only client and texts a code only for invited numbers', async () => {
    const stamp = Date.now()
    const suffix = String(stamp).slice(-7)
    const formatted = `(801) ${suffix.slice(0, 3)}-${suffix.slice(3)}`
    const e164 = `+1801${suffix}`

    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Phone Only Client',
        phone: formatted,
        password: `unused-${stamp}`,
        role: 'client',
        smsOptIn: true,
        accountEnabled: true,
      } as never,
    })

    expect(client.phone).toBe(e164)
    expect(client.email).toBe(placeholderEmailForPhone(e164))

    const unknown = await requestLoginCode(payload, '(801) 555-0000')
    expect(unknown.sent).toBe(false)
    expect(getDryRunLoginCode('+18015550000')).toBeNull()

    const invited = await requestLoginCode(payload, formatted)
    expect(invited.sent).toBe(true)
    const code = getDryRunLoginCode(e164)
    expect(code).toMatch(/^\d{6}$/)

    const cooldown = await requestLoginCode(payload, e164)
    expect(cooldown.sent).toBe(false)
    expect(cooldown.rateLimited).toBe(true)
  })

  it('verifies a valid code, rejects wrong or expired codes, and issues a 90-day session', async () => {
    const stamp = Date.now() + 17
    const suffix = String(stamp).slice(-7)
    const phone = `+1802${suffix}`
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'OTP Client',
        phone,
        password: `unused-${stamp}`,
        role: 'client',
        smsOptIn: true,
        accountEnabled: true,
      } as never,
    })

    await requestLoginCode(payload, phone)
    const code = getDryRunLoginCode(phone)
    expect(code).toBeTruthy()

    const wrong = await verifyLoginCode(payload, phone, '000000')
    expect(wrong.ok).toBe(false)

    const verified = await verifyLoginCode(payload, phone, String(code))
    expect(verified.ok).toBe(true)

    const session = await issueUserSession(payload, client)
    expect(session.maxAge).toBe(SESSION_MAX_AGE_SECONDS)
    const headers = new Headers({ cookie: `payload-token=${session.token}` })
    const auth = await payload.auth({ headers })
    expect(auth.user?.id).toBe(client.id)

    const previous = await payload.find({
      collection: 'login-codes',
      overrideAccess: true,
      limit: 10,
      where: { phone: { equals: phone } },
    })
    for (const row of previous.docs) {
      await payload.update({
        collection: 'login-codes',
        id: row.id,
        overrideAccess: true,
        data: { createdAt: new Date(Date.now() - 31_000).toISOString() } as never,
      })
    }
    await requestLoginCode(payload, phone)
    const latest = await payload.find({
      collection: 'login-codes',
      overrideAccess: true,
      limit: 1,
      sort: '-createdAt',
      where: { phone: { equals: phone } },
    })
    const latestCode = latest.docs[0]
    if (!latestCode) throw new Error('Expected a login code row')
    await payload.update({
      collection: 'login-codes',
      id: latestCode.id,
      overrideAccess: true,
      data: { expiresAt: new Date(Date.now() - 1000).toISOString() },
    })
    const expired = await verifyLoginCode(payload, phone, getDryRunLoginCode(phone) || '123456')
    expect(expired.ok).toBe(false)
  })

  it('does not send a login code to a client whose account is not enabled', async () => {
    const stamp = Date.now() + 29
    const phone = `+1804${String(stamp).slice(-7)}`
    await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Uninvited Client',
        phone,
        password: `unused-${stamp}`,
        role: 'client',
        smsOptIn: true,
        accountEnabled: false,
      } as never,
    })

    const blocked = await requestLoginCode(payload, phone)
    expect(blocked.sent).toBe(false)
    expect(getDryRunLoginCode(phone)).toBeNull()
  })

  it('lets admins sign in with email and password', async () => {
    const adminEmail = process.env.SEED_ADMIN_EMAIL || 'leisel@example.com'
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'local-dev-admin-password'
    const admin = await findUserForLogin(payload, adminEmail)
    expect(admin?.role).toBe('admin')
    const login = await payload.login({
      collection: 'users',
      data: { email: adminEmail, password: adminPassword },
    })
    expect(login.user?.id).toBe(admin?.id)
  })

  it('lets an admin sign in with SMS OTP and receive a studio session', async () => {
    const stamp = Date.now() + 41
    const phone = `+1803${String(stamp).slice(-7)}`
    const admin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: { seed: true },
      data: {
        displayName: 'OTP Admin',
        email: `otp-admin-${stamp}@example.com`,
        phone,
        password: `unused-${stamp}`,
        role: 'admin',
        smsOptIn: true,
      },
    })

    const requested = await requestLoginCode(payload, phone)
    expect(requested.sent).toBe(true)
    const verified = await verifyLoginCode(payload, phone, getDryRunLoginCode(phone) || '')
    expect(verified.ok).toBe(true)
    if (verified.ok) {
      expect(verified.user.role).toBe('admin')
      const session = await issueUserSession(payload, admin)
      const auth = await payload.auth({
        headers: new Headers({ cookie: `payload-token=${session.token}` }),
      })
      expect(auth.user?.id).toBe(admin.id)
      expect(auth.user && 'role' in auth.user ? auth.user.role : null).toBe('admin')
    }
  })
})
