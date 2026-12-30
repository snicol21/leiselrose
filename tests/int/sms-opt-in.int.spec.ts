import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { backfillClientSmsOptIn } from '../../src/lib/sms-opt-in'
import { enableAndSendWelcomeInvite } from '../../src/lib/welcome'
import { getDryRunLoginCode, requestLoginCode, verifyLoginCode } from '../../src/lib/otp'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('client SMS opt-in', () => {
  let payload: Payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterAll(async () => {
    await payload.db.destroy?.()
  })

  it('opts a client in after a welcome invite and after SMS sign-in, and never overrides STOP', async () => {
    const stamp = Date.now()
    const phone = `+1805${String(stamp).slice(-7)}`
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Invite Opt In Client',
        firstName: 'Invite',
        lastName: 'Client',
        phone,
        password: `unused-${stamp}`,
        role: 'client',
        smsOptIn: false,
        accountEnabled: false,
      } as never,
    })

    expect(client.smsOptIn).toBe(false)
    const welcome = await enableAndSendWelcomeInvite({ payload, client })
    expect(['sent', 'dry_run']).toContain(welcome.deliveryStatus)
    const afterInvite = await payload.findByID({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
    })
    expect(afterInvite.smsOptIn).toBe(true)
    expect(afterInvite.smsOptedOutAt).toBeFalsy()

    const stoppedPhone = `+1806${String(stamp + 3).slice(-7)}`
    const stopped = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Stopped Client',
        firstName: 'Stopped',
        lastName: 'Client',
        phone: stoppedPhone,
        password: `unused-stop-${stamp}`,
        role: 'client',
        smsOptIn: false,
        smsOptedOutAt: new Date().toISOString(),
        accountEnabled: true,
      } as never,
    })
    await enableAndSendWelcomeInvite({ payload, client: stopped })
    const afterStopInvite = await payload.findByID({
      collection: 'users',
      id: stopped.id,
      overrideAccess: true,
    })
    expect(afterStopInvite.smsOptIn).toBe(false)
    expect(afterStopInvite.smsOptedOutAt).toBeTruthy()

    const signInPhone = `+1807${String(stamp + 7).slice(-7)}`
    const signInClient = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Sign In Opt In Client',
        firstName: 'Signin',
        lastName: 'Client',
        phone: signInPhone,
        password: `unused-signin-${stamp}`,
        role: 'client',
        smsOptIn: false,
        accountEnabled: true,
      } as never,
    })
    const requested = await requestLoginCode(payload, signInPhone)
    expect(requested.sent).toBe(true)
    const verified = await verifyLoginCode(payload, signInPhone, getDryRunLoginCode(signInPhone) || '')
    expect(verified.ok).toBe(true)
    const afterSignIn = await payload.findByID({
      collection: 'users',
      id: signInClient.id,
      overrideAccess: true,
    })
    expect(afterSignIn.smsOptIn).toBe(true)
  })

  it('backfills eligible clients once and leaves admins and STOP rows unchanged', async () => {
    const stamp = Date.now() + 11
    const eligible = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Backfill Client',
        firstName: 'Backfill',
        lastName: 'Client',
        phone: `+1808${String(stamp).slice(-7)}`,
        password: `unused-backfill-${stamp}`,
        role: 'client',
        smsOptIn: false,
        accountEnabled: true,
      } as never,
    })
    const admin = await payload.create({
      collection: 'users',
      overrideAccess: true,
      context: { seed: true },
      data: {
        displayName: 'Backfill Admin',
        email: `backfill-admin-${stamp}@example.com`,
        phone: `+1809${String(stamp).slice(-7)}`,
        password: `unused-admin-${stamp}`,
        role: 'admin',
        smsOptIn: false,
      },
    })
    const stopped = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Backfill Stopped',
        firstName: 'Backfill',
        lastName: 'Stopped',
        phone: `+1810${String(stamp).slice(-7)}`,
        password: `unused-stopped-${stamp}`,
        role: 'client',
        smsOptIn: false,
        smsOptedOutAt: new Date().toISOString(),
        accountEnabled: true,
      } as never,
    })

    const first = await backfillClientSmsOptIn(payload)
    expect(first.updated).toBeGreaterThanOrEqual(1)
    const second = await backfillClientSmsOptIn(payload)
    expect(second.updated).toBe(0)

    const refreshedEligible = await payload.findByID({
      collection: 'users',
      id: eligible.id,
      overrideAccess: true,
    })
    const refreshedAdmin = await payload.findByID({
      collection: 'users',
      id: admin.id,
      overrideAccess: true,
    })
    const refreshedStopped = await payload.findByID({
      collection: 'users',
      id: stopped.id,
      overrideAccess: true,
    })
    expect(refreshedEligible.smsOptIn).toBe(true)
    expect(refreshedAdmin.smsOptIn).toBe(false)
    expect(refreshedStopped.smsOptIn).toBe(false)
  })
})
