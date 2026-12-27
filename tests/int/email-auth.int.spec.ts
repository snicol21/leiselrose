import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { getPayload, type Payload } from 'payload'
import config from '../../src/payload.config'
import { EMAIL_UNAVAILABLE_ERROR } from '../../src/lib/email'
import { requestEmailLoginCode, verifyEmailLoginCode } from '../../src/lib/otp'
import { issueUserSession } from '../../src/lib/session'
import { SESSION_MAX_AGE_SECONDS } from '../../src/lib/constants'

const hasDb = Boolean(process.env.DATABASE_URL && process.env.PAYLOAD_SECRET)

describe.skipIf(!hasDb)('passwordless email auth', () => {
  let payload: Payload
  const originalKey = process.env.RESEND_API_KEY
  const originalEmailDryRun = process.env.EMAIL_DRY_RUN
  const originalIntegrationMode = process.env.INTEGRATION_TEST_MODE

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  afterEach(() => {
    process.env.RESEND_API_KEY = originalKey
    if (originalEmailDryRun === undefined) delete process.env.EMAIL_DRY_RUN
    else process.env.EMAIL_DRY_RUN = originalEmailDryRun
    if (originalIntegrationMode === undefined) delete process.env.INTEGRATION_TEST_MODE
    else process.env.INTEGRATION_TEST_MODE = originalIntegrationMode
    vi.unstubAllGlobals()
  })

  afterAll(async () => {
    process.env.RESEND_API_KEY = originalKey
    if (originalEmailDryRun === undefined) delete process.env.EMAIL_DRY_RUN
    else process.env.EMAIL_DRY_RUN = originalEmailDryRun
    if (originalIntegrationMode === undefined) delete process.env.INTEGRATION_TEST_MODE
    else process.env.INTEGRATION_TEST_MODE = originalIntegrationMode
    await payload.db.destroy?.()
  })

  it('creates an email-only client and refuses email codes when Resend is unset', async () => {
    const stamp = Date.now()
    const email = `email-only-${stamp}@example.com`
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Email Only Client',
        email,
        password: `unused-${stamp}`,
        role: 'client',
        smsOptIn: false,
        accountEnabled: true,
      } as never,
    })

    expect(client.email).toBe(email)
    expect(client.phone).toBeFalsy()

    delete process.env.RESEND_API_KEY
    delete process.env.EMAIL_DRY_RUN
    delete process.env.INTEGRATION_TEST_MODE
    const missing = await requestEmailLoginCode(payload, email)
    expect(missing.sent).toBe(false)
    expect(missing.ok).toBe(false)
    if (!missing.ok) {
      expect(missing.error).toBe(EMAIL_UNAVAILABLE_ERROR)
    }
  })

  it('sends the same 6-digit code by email and issues a 90-day session', async () => {
    const stamp = Date.now() + 9
    const email = `otp-email-${stamp}@example.com`
    const client = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName: 'Email OTP Client',
        email,
        password: `unused-${stamp}`,
        role: 'client',
        accountEnabled: true,
      } as never,
    })

    process.env.RESEND_API_KEY = 're_test_key'
    delete process.env.EMAIL_DRY_RUN
    delete process.env.INTEGRATION_TEST_MODE
    let sentCode = ''
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body || '{}')) as { text?: string }
        sentCode = body.text?.match(/\d{6}/)?.[0] || ''
        return new Response(JSON.stringify({ id: 'email_test' }), { status: 200 })
      }),
    )

    const unknown = await requestEmailLoginCode(payload, 'nobody@example.com')
    expect(unknown.sent).toBe(false)

    const invited = await requestEmailLoginCode(payload, email)
    expect(invited.sent).toBe(true)
    expect(sentCode).toMatch(/^\d{6}$/)

    const cooldown = await requestEmailLoginCode(payload, email)
    expect(cooldown.sent).toBe(false)
    expect(cooldown.rateLimited).toBe(true)

    const verified = await verifyEmailLoginCode(payload, email, sentCode)
    expect(verified.ok).toBe(true)

    const session = await issueUserSession(payload, client)
    expect(session.maxAge).toBe(SESSION_MAX_AGE_SECONDS)
  })
})
