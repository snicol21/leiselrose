import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payload } from 'payload'
import type { User } from '../../src/payload-types'
import { welcomeLoginUrl } from '../../src/lib/otp'
import {
  inviteLinkReplySmsBody,
  receiptSmsBody,
  reminderSmsBody,
  welcomeInviteSmsBody,
} from '../../src/lib/sms-templates'
import { STUDIO_VCARD_MEDIA_URL } from '../../src/lib/studio-vcard'

const sendStudioSmsMock = vi.hoisted(() => vi.fn())
const requireStaffPayload = vi.hoisted(() => vi.fn())

vi.mock('../../src/lib/sms', () => ({
  sendStudioSms: sendStudioSmsMock,
}))

vi.mock('@/lib/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/lib/http')>()
  return {
    ...actual,
    requireStaffPayload,
  }
})

import { POST } from '../../src/app/(frontend)/api/studio/sms/test/route'
import { jsonError } from '../../src/lib/http'
import {
  buildStudioTestSmsBody,
  sendStudioTestSms,
  studioTestSmsSentMessage,
} from '../../src/lib/studio-test-sms'

const ORIGINAL_APP_URL = process.env.NEXT_PUBLIC_APP_URL

const admin = {
  id: 7,
  role: 'admin',
  phone: '+18015543307',
  firstName: 'Spencer',
  lastName: 'Nicol',
  displayName: 'Spencer Nicol',
  smsOptIn: false,
  smsOptedOutAt: null,
  accountEnabled: true,
  welcomeSentAt: null,
  alsoClient: false,
} as User

const otherAdmin = {
  ...admin,
  id: 8,
  phone: '+18015550000',
  firstName: 'Leisel',
  displayName: 'Leisel',
} as User

const clientUser = {
  ...admin,
  id: 21,
  role: 'client',
  phone: '+18015551234',
  firstName: 'Sarah',
} as User

function mockPayload(opts?: {
  admin?: User
  ownReceipt?: { receiptShareToken?: string | null; title?: string | null } | null
  newestReceipt?: { receiptShareToken?: string | null; title?: string | null } | null
  appointmentAt?: string | null
  recentBodies?: string[]
}): Payload {
  const current = opts?.admin || admin
  return {
    findByID: vi.fn(async () => current),
    update: vi.fn(),
    create: vi.fn(),
    find: vi.fn(async ({ collection, where }: { collection: string; where?: unknown }) => {
      if (collection === 'sms-messages') {
        const docs = (opts?.recentBodies || []).map((body, index) => ({ id: index + 1, body }))
        return { docs, totalDocs: docs.length }
      }
      if (collection === 'appointments') {
        return {
          docs: opts?.appointmentAt ? [{ scheduledFor: opts.appointmentAt }] : [],
          totalDocs: opts?.appointmentAt ? 1 : 0,
        }
      }
      if (collection === 'nail-sets') {
        const whereText = JSON.stringify(where || {})
        if (whereText.includes('"client"')) {
          return {
            docs: opts?.ownReceipt ? [opts.ownReceipt] : [],
            totalDocs: opts?.ownReceipt ? 1 : 0,
          }
        }
        return {
          docs: opts?.newestReceipt ? [opts.newestReceipt] : [],
          totalDocs: opts?.newestReceipt ? 1 : 0,
        }
      }
      return { docs: [], totalDocs: 0 }
    }),
  } as unknown as Payload
}

describe('studio test SMS', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_APP_URL = 'https://leiselrose.com'
    sendStudioSmsMock.mockReset()
    requireStaffPayload.mockReset()
    sendStudioSmsMock.mockResolvedValue({ status: 'dry_run', id: 1 })
  })

  afterEach(() => {
    if (ORIGINAL_APP_URL === undefined) delete process.env.NEXT_PUBLIC_APP_URL
    else process.env.NEXT_PUBLIC_APP_URL = ORIGINAL_APP_URL
  })

  it('rejects anonymous and client callers on the API', async () => {
    requireStaffPayload.mockResolvedValue({
      user: null,
      payload: null,
      error: jsonError('Studio access required.', 401),
    })
    const anonymous = await POST(
      new Request('http://localhost/api/studio/sms/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: 'invite' }),
      }),
    )
    expect(anonymous.status).toBe(401)
    expect(sendStudioSmsMock).not.toHaveBeenCalled()

    const payload = mockPayload({ admin: clientUser })
    const denied = await sendStudioTestSms({
      payload,
      admin: clientUser,
      template: 'invite',
    })
    expect(denied).toEqual({ ok: false, error: 'Studio access required.', statusCode: 401 })
    expect(sendStudioSmsMock).not.toHaveBeenCalled()
    expect(payload.update).not.toHaveBeenCalled()
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('sends only to the signed-in admin phone and ignores another number in the request', async () => {
    const payload = mockPayload()
    requireStaffPayload.mockResolvedValue({ user: admin, payload, error: null })

    const response = await POST(
      new Request('http://localhost/api/studio/sms/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template: 'invite', phone: otherAdmin.phone, to: '+19995550123' }),
      }),
    )
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(body.message).toBe('Sent to (801) 554-3307')
    expect(sendStudioSmsMock).toHaveBeenCalledTimes(1)
    const sent = sendStudioSmsMock.mock.calls[0]?.[0] as
      | { client: { phone: string; id: number } }
      | undefined
    if (!sent) throw new Error('Expected a studio SMS send')
    expect(sent.client.phone).toBe('+18015543307')
    expect(sent.client.id).toBe(admin.id)
    expect(sent.client.phone).not.toBe(otherAdmin.phone)
    expect(payload.update).not.toHaveBeenCalled()
    expect(payload.create).not.toHaveBeenCalled()
  })

  it('matches production invite, receipt, sign-in, and reminder templates', async () => {
    const payload = mockPayload({
      ownReceipt: { receiptShareToken: 'tok_admin_recent', title: 'Peach set' },
      appointmentAt: '2026-12-30T18:00:00.000Z',
    })
    const person = {
      firstName: admin.firstName,
      lastName: admin.lastName,
      displayName: admin.displayName,
    }

    const invite = await buildStudioTestSmsBody({ payload, admin, template: 'invite' })
    expect(invite).toEqual({
      body: welcomeInviteSmsBody({ ...person, loginUrl: welcomeLoginUrl() }),
      kind: 'invite',
      mediaUrl: STUDIO_VCARD_MEDIA_URL,
    })

    const receipt = await buildStudioTestSmsBody({ payload, admin, template: 'receipt' })
    expect(receipt).toEqual({
      body: receiptSmsBody('tok_admin_recent', 'Peach set', person),
      kind: 'receipt',
    })

    const signin = await buildStudioTestSmsBody({ payload, admin, template: 'signin' })
    expect(signin).toEqual({
      body: inviteLinkReplySmsBody(person),
      kind: 'login',
    })

    const reminder = await buildStudioTestSmsBody({ payload, admin, template: 'reminder' })
    expect(reminder).toEqual({
      body: reminderSmsBody('2026-12-30T18:00:00.000Z', person),
      kind: 'reminder',
    })

    await sendStudioTestSms({ payload, admin, template: 'invite' })
    const inviteSend = sendStudioSmsMock.mock.calls[0]?.[0] as { body: string } | undefined
    if (!inviteSend) throw new Error('Expected a studio invite send')
    expect(inviteSend).toMatchObject({
      kind: 'invite',
      body: welcomeInviteSmsBody({ ...person, loginUrl: welcomeLoginUrl() }),
      mediaUrl: STUDIO_VCARD_MEDIA_URL,
      skipStudioRateLimit: true,
    })
    expect(inviteSend.body).toContain('Hi Spencer!')
  })

  it('falls back to the newest studio receipt when the admin has none', async () => {
    const payload = mockPayload({
      newestReceipt: { receiptShareToken: 'tok_newest_set', title: 'Gold chrome' },
    })
    const receipt = await buildStudioTestSmsBody({ payload, admin, template: 'receipt' })
    expect(receipt).toEqual({
      body: receiptSmsBody('tok_newest_set', 'Gold chrome', {
        firstName: admin.firstName,
        lastName: admin.lastName,
        displayName: admin.displayName,
      }),
      kind: 'receipt',
    })
  })

  it('rate limits an admin after 10 test texts in an hour', async () => {
    const payload = mockPayload({
      recentBodies: Array.from({ length: 10 }, (_, index) => `Test body ${index}`),
    })
    const result = await sendStudioTestSms({ payload, admin, template: 'signin' })
    expect(result).toEqual({
      ok: false,
      error: 'You can send 10 test texts per hour. Try again later.',
      statusCode: 429,
    })
    expect(sendStudioSmsMock).not.toHaveBeenCalled()
  })

  it('does not count login codes toward the test text rate limit', async () => {
    const payload = mockPayload({
      recentBodies: [
        ...Array.from({ length: 9 }, (_, index) => `Test body ${index}`),
        'Your Leisel Rose sign-in code is 123456. It expires in 10 minutes.',
      ],
    })
    const result = await sendStudioTestSms({ payload, admin, template: 'signin' })
    expect(result.ok).toBe(true)
    expect(sendStudioSmsMock).toHaveBeenCalledTimes(1)
  })

  it('formats the confirmation with the existing US phone display', () => {
    expect(studioTestSmsSentMessage('+18015543307')).toBe('Sent to (801) 554-3307')
  })
})
