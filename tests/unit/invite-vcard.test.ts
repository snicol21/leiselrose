import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import type { User } from '../../src/payload-types'
import { STUDIO_VCARD_MEDIA_URL } from '../../src/lib/studio-vcard'

const sendStudioSmsMock = vi.hoisted(() => vi.fn())

vi.mock('../../src/lib/sms', () => ({
  sendStudioSms: sendStudioSmsMock,
}))

import { sendWelcomeText } from '../../src/lib/client-invites'
import { enableAndSendWelcomeInvite } from '../../src/lib/welcome'

const ROOT = path.resolve(__dirname, '../..')
const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL

function mockPayload(): Payload {
  return {
    update: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 12, ...data })),
  } as unknown as Payload
}

const client = {
  id: 12,
  phone: '+18015551234',
  smsOptIn: true,
  smsOptedOutAt: null,
  firstName: 'Sarah',
  lastName: 'Lane',
  displayName: 'Sarah Lane',
  email: 'sarah@example.com',
  role: 'client',
} as User

describe('welcome invite MMS attachment', () => {
  beforeEach(() => {
    sendStudioSmsMock.mockReset()
    sendStudioSmsMock.mockResolvedValue({ status: 'dry_run', id: 1 })
    process.env.NEXT_PUBLIC_APP_URL = 'https://leiselrose.com'
  })

  afterEach(() => {
    if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
  })

  it('attaches the studio vCard on welcome invite sends', async () => {
    await enableAndSendWelcomeInvite({ payload: mockPayload(), client })
    expect(sendStudioSmsMock).toHaveBeenCalledTimes(1)
    expect(sendStudioSmsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'invite',
        mediaUrl: STUDIO_VCARD_MEDIA_URL,
      }),
    )
    const inviteCall = sendStudioSmsMock.mock.calls[0]?.[0] as
      | { body: string; fallbackBody: string }
      | undefined
    if (!inviteCall) throw new Error('Expected a welcome SMS call')
    const body = inviteCall.body
    const fallbackBody = inviteCall.fallbackBody
    expect(body.endsWith('https://leiselrose.com/login')).toBe(true)
    expect(body).toContain('Tip: Tap the contact card to save this number.')
    expect(fallbackBody.endsWith('https://leiselrose.com/login')).toBe(true)
    expect(fallbackBody).not.toContain('Tip: Tap the contact card to save this number.')
  })

  it('attaches the studio vCard when Studio resends the invite text', async () => {
    await sendWelcomeText({ payload: mockPayload(), client, sendSms: true })
    expect(sendStudioSmsMock).toHaveBeenCalledTimes(1)
    expect(sendStudioSmsMock).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'invite',
        mediaUrl: STUDIO_VCARD_MEDIA_URL,
      }),
    )
    const inviteCall = sendStudioSmsMock.mock.calls[0]?.[0] as
      | { body: string; fallbackBody: string }
      | undefined
    if (!inviteCall) throw new Error('Expected a welcome SMS call')
    const body = inviteCall.body
    const fallbackBody = inviteCall.fallbackBody
    expect(body.endsWith('https://leiselrose.com/login')).toBe(true)
    expect(body).toContain('Tip: Tap the contact card to save this number.')
    expect(fallbackBody.endsWith('https://leiselrose.com/login')).toBe(true)
    expect(fallbackBody).not.toContain('Tip: Tap the contact card to save this number.')
  })

  it('keeps receipts, codes, reminders, replies, and referral texts on plain SMS', () => {
    const files = [
      'src/lib/otp.ts',
      'src/lib/referrals.ts',
      'src/lib/sms-inbound-reply.ts',
      'src/app/(frontend)/api/studio/sets/route.ts',
      'src/app/(frontend)/api/studio/appointments/[id]/remind/route.ts',
      'src/app/(frontend)/api/twilio/inbound/route.ts',
    ]
    for (const file of files) {
      const source = readFileSync(path.join(ROOT, file), 'utf8')
      expect(source, file).not.toContain('mediaUrl')
      expect(source, file).not.toContain('STUDIO_VCARD_MEDIA_URL')
    }

    expect(readFileSync(path.join(ROOT, 'src/lib/welcome.ts'), 'utf8')).toContain(
      'mediaUrl: STUDIO_VCARD_MEDIA_URL',
    )
    expect(readFileSync(path.join(ROOT, 'src/lib/client-invites.ts'), 'utf8')).toContain(
      'mediaUrl: STUDIO_VCARD_MEDIA_URL',
    )
  })
})
