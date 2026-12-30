import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import { STUDIO_VCARD_MEDIA_URL } from '../../src/lib/studio-vcard'

const create = vi.hoisted(() => vi.fn())

vi.mock('twilio', () => ({
  default: () => ({
    messages: { create },
  }),
}))

import { sendStudioSms } from '../../src/lib/sms'

function firstCreateArg() {
  const call = create.mock.calls[0]?.[0]
  if (!call) throw new Error('Expected a Twilio create call')
  return call as { body: string; from: string; to: string; mediaUrl?: string[] }
}

const ORIGINAL_ENV = {
  sid: process.env.TWILIO_ACCOUNT_SID,
  token: process.env.TWILIO_AUTH_TOKEN,
  from: process.env.TWILIO_FROM_NUMBER,
  dryRun: process.env.SMS_DRY_RUN,
  integration: process.env.INTEGRATION_TEST_MODE,
  vercel: process.env.VERCEL_ENV,
}

function restoreEnv() {
  const restore = (key: string, value: string | undefined) => {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  restore('TWILIO_ACCOUNT_SID', ORIGINAL_ENV.sid)
  restore('TWILIO_AUTH_TOKEN', ORIGINAL_ENV.token)
  restore('TWILIO_FROM_NUMBER', ORIGINAL_ENV.from)
  restore('SMS_DRY_RUN', ORIGINAL_ENV.dryRun)
  restore('INTEGRATION_TEST_MODE', ORIGINAL_ENV.integration)
  restore('VERCEL_ENV', ORIGINAL_ENV.vercel)
}

function liveTwilioEnv() {
  process.env.TWILIO_ACCOUNT_SID = 'ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'
  process.env.TWILIO_AUTH_TOKEN = 'test-twilio-token'
  process.env.TWILIO_FROM_NUMBER = '+18557746139'
  delete process.env.SMS_DRY_RUN
  delete process.env.INTEGRATION_TEST_MODE
  delete process.env.VERCEL_ENV
}

function mockPayload(): Payload {
  return {
    count: vi.fn(async () => ({ totalDocs: 0 })),
    create: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 1, ...data })),
  } as unknown as Payload
}

const client = {
  id: 12,
  phone: '+18015551234',
  smsOptIn: true,
  smsOptedOutAt: null,
}

describe('studio SMS send helper', () => {
  beforeEach(() => {
    create.mockReset()
    liveTwilioEnv()
  })

  afterEach(() => {
    restoreEnv()
  })

  it('passes mediaUrl on MMS sends and omits it on plain SMS', async () => {
    create.mockResolvedValue({ sid: 'SMplain' })

    await sendStudioSms({
      payload: mockPayload(),
      client,
      kind: 'reminder',
      body: 'Reminder from Leisel Rose',
    })
    expect(create).toHaveBeenCalledTimes(1)
    expect(firstCreateArg()).toEqual({
      body: 'Reminder from Leisel Rose',
      from: '+18557746139',
      to: '+18015551234',
    })
    expect(firstCreateArg().mediaUrl).toBeUndefined()

    create.mockClear()
    create.mockResolvedValue({ sid: 'SMreceipt' })
    await sendStudioSms({
      payload: mockPayload(),
      client,
      kind: 'receipt',
      body: 'Receipt from Leisel Rose',
    })
    expect(firstCreateArg().mediaUrl).toBeUndefined()

    create.mockClear()
    create.mockResolvedValue({ sid: 'SMlogin' })
    await sendStudioSms({
      payload: mockPayload(),
      client,
      kind: 'login',
      body: 'Your sign-in code is 123456.',
    })
    expect(firstCreateArg().mediaUrl).toBeUndefined()

    create.mockClear()
    create.mockResolvedValue({ sid: 'SMreferral' })
    await sendStudioSms({
      payload: mockPayload(),
      client,
      kind: 'referral',
      body: 'A client referred a friend.',
    })
    expect(firstCreateArg().mediaUrl).toBeUndefined()

    create.mockClear()
    create.mockResolvedValue({ sid: 'SMmms' })
    await sendStudioSms({
      payload: mockPayload(),
      client,
      kind: 'invite',
      body: 'Invite with card',
      mediaUrl: STUDIO_VCARD_MEDIA_URL,
    })
    expect(create).toHaveBeenCalledTimes(1)
    expect(firstCreateArg()).toEqual({
      body: 'Invite with card',
      from: '+18557746139',
      to: '+18015551234',
      mediaUrl: [STUDIO_VCARD_MEDIA_URL],
    })
  })

  it('falls back to plain SMS when the MMS send fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    create
      .mockRejectedValueOnce(new Error('MMS media URL could not be fetched'))
      .mockResolvedValueOnce({ sid: 'SMfallback' })

    const result = await sendStudioSms({
      payload: mockPayload(),
      client,
      kind: 'invite',
      body: 'Invite with card\n\nTip: Tap the contact card to save this number.',
      fallbackBody: 'Invite with card',
      mediaUrl: STUDIO_VCARD_MEDIA_URL,
    })

    expect(result.status).toBe('sent')
    expect(create).toHaveBeenCalledTimes(2)
    expect(firstCreateArg().mediaUrl).toEqual([STUDIO_VCARD_MEDIA_URL])
    expect(firstCreateArg().body).toContain('Tip: Tap the contact card to save this number.')
    const fallbackCall = create.mock.calls[1]?.[0]
    if (!fallbackCall) throw new Error('Expected a fallback SMS call')
    expect(fallbackCall).toEqual({
      body: 'Invite with card',
      from: '+18557746139',
      to: '+18015551234',
    })
    expect(errorSpy).toHaveBeenCalled()
    errorSpy.mockRestore()
  })
})
