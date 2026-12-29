import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { isStaff } from './access'
import { SMS_TEST_SEND_LIMIT_PER_HOUR, SMS_TEST_SEND_WINDOW_MS } from './constants'
import { welcomeLoginUrl } from './otp'
import { formatPhoneDisplay, normalizePhoneToE164 } from './phone'
import { sendStudioSms, type SmsStatus } from './sms'
import {
  inviteLinkReplySmsBody,
  receiptSmsBody,
  reminderSmsBody,
  welcomeInviteSmsBody,
} from './sms-templates'
import { STUDIO_VCARD_MEDIA_URL } from './studio-vcard'
import {
  parseStudioTestSmsTemplate,
  type StudioTestSmsTemplate,
} from './studio-test-sms-copy'

const LOGIN_CODE_BODY_PREFIX = 'Your Leisel Rose sign-in code is '

export type StudioTestSmsSendResult =
  | {
      ok: true
      status: SmsStatus
      sentTo: string
      message: string
      template: StudioTestSmsTemplate
    }
  | {
      ok: false
      error: string
      statusCode: number
    }

export function studioTestSmsSentMessage(phone: string): string {
  return `Sent to ${formatPhoneDisplay(phone)}`
}

function adminGreetingPerson(admin: Pick<User, 'firstName' | 'lastName' | 'displayName'>) {
  return {
    firstName: admin.firstName,
    lastName: admin.lastName,
    displayName: admin.displayName,
  }
}

async function findReceiptSetForTest(payload: Payload, adminId: number) {
  const own = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    sort: '-completedAt',
    where: {
      and: [{ client: { equals: adminId } }, { receiptShareToken: { exists: true } }],
    },
  })
  const ownSet = own.docs[0]
  if (ownSet?.receiptShareToken) return ownSet

  const newest = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    sort: '-completedAt',
    where: { receiptShareToken: { exists: true } },
  })
  return newest.docs[0] || null
}

async function findReminderTimeForTest(payload: Payload, adminId: number): Promise<string> {
  const upcoming = await payload.find({
    collection: 'appointments',
    overrideAccess: true,
    depth: 0,
    limit: 1,
    sort: 'scheduledFor',
    where: {
      and: [
        { client: { equals: adminId } },
        { status: { equals: 'scheduled' } },
        { scheduledFor: { greater_than_equal: new Date().toISOString() } },
      ],
    },
  })
  if (upcoming.docs[0]?.scheduledFor) return upcoming.docs[0].scheduledFor
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
}

export async function buildStudioTestSmsBody(opts: {
  payload: Payload
  admin: User
  template: StudioTestSmsTemplate
}): Promise<{ body: string; kind: 'invite' | 'receipt' | 'login' | 'reminder'; mediaUrl?: string } | { error: string }> {
  const person = adminGreetingPerson(opts.admin)

  if (opts.template === 'invite') {
    return {
      body: welcomeInviteSmsBody({
        ...person,
        loginUrl: welcomeLoginUrl(),
      }),
      kind: 'invite',
      mediaUrl: STUDIO_VCARD_MEDIA_URL,
    }
  }

  if (opts.template === 'signin') {
    return {
      body: inviteLinkReplySmsBody(person),
      kind: 'login',
    }
  }

  if (opts.template === 'reminder') {
    const when = await findReminderTimeForTest(opts.payload, opts.admin.id)
    return {
      body: reminderSmsBody(when, person),
      kind: 'reminder',
    }
  }

  const set = await findReceiptSetForTest(opts.payload, opts.admin.id)
  if (!set?.receiptShareToken) {
    return { error: 'No receipt is available to test yet. Add a set first.' }
  }
  return {
    body: receiptSmsBody(set.receiptShareToken, set.title, person),
    kind: 'receipt',
  }
}

async function countRecentStudioTestSms(payload: Payload, admin: Pick<User, 'id' | 'phone'>): Promise<number> {
  const phone = normalizePhoneToE164(admin.phone)
  if (!phone) return 0
  const windowStart = new Date(Date.now() - SMS_TEST_SEND_WINDOW_MS).toISOString()
  const recent = await payload.find({
    collection: 'sms-messages',
    overrideAccess: true,
    depth: 0,
    limit: 100,
    sort: '-sentAt',
    where: {
      and: [
        { client: { equals: admin.id } },
        { toPhone: { equals: phone } },
        { sentAt: { greater_than: windowStart } },
        { status: { in: ['sent', 'dry_run'] } },
        { kind: { in: ['invite', 'receipt', 'login', 'reminder'] } },
      ],
    },
  })
  return recent.docs.filter((row) => !String(row.body || '').startsWith(LOGIN_CODE_BODY_PREFIX)).length
}

export async function sendStudioTestSms(opts: {
  payload: Payload
  admin: User
  template: unknown
}): Promise<StudioTestSmsSendResult> {
  if (!isStaff(opts.admin)) {
    return { ok: false, error: 'Studio access required.', statusCode: 401 }
  }

  const template = parseStudioTestSmsTemplate(opts.template)
  if (!template) {
    return { ok: false, error: 'Choose a test text to send.', statusCode: 400 }
  }

  const admin = await opts.payload.findByID({
    collection: 'users',
    id: opts.admin.id,
    overrideAccess: true,
  })
  if (!isStaff(admin)) {
    return { ok: false, error: 'Studio access required.', statusCode: 401 }
  }

  const phone = normalizePhoneToE164(admin.phone)
  if (!phone) {
    return { ok: false, error: 'Add a phone number to your admin account first.', statusCode: 400 }
  }
  if (admin.smsOptedOutAt) {
    return {
      ok: false,
      error: 'This phone replied STOP, so test texts cannot be sent.',
      statusCode: 400,
    }
  }

  const recentCount = await countRecentStudioTestSms(opts.payload, { id: admin.id, phone })
  if (recentCount >= SMS_TEST_SEND_LIMIT_PER_HOUR) {
    return {
      ok: false,
      error: 'You can send 10 test texts per hour. Try again later.',
      statusCode: 429,
    }
  }

  const built = await buildStudioTestSmsBody({ payload: opts.payload, admin, template })
  if ('error' in built) {
    return { ok: false, error: built.error, statusCode: 400 }
  }

  const sms = await sendStudioSms({
    payload: opts.payload,
    client: {
      id: admin.id,
      phone,
      smsOptIn: true,
      smsOptedOutAt: null,
    },
    kind: built.kind,
    body: built.body,
    skipStudioRateLimit: true,
    mediaUrl: built.mediaUrl,
  })

  if (sms.status === 'sent' || sms.status === 'dry_run') {
    return {
      ok: true,
      status: sms.status,
      sentTo: formatPhoneDisplay(phone),
      message: studioTestSmsSentMessage(phone),
      template,
    }
  }

  return {
    ok: false,
    error: sms.error || 'Could not send the test text.',
    statusCode: 502,
  }
}
