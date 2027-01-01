import type { Payload, Where } from 'payload'
import twilio from 'twilio'
import type { User } from '@/payload-types'
import { SMS_DAILY_STUDIO_LIMIT, SMS_RATE_LIMIT_PER_CLIENT, SMS_RATE_LIMIT_WINDOW_MS } from './constants'
import { captureOutbound } from './outbound-capture'
import { normalizePhoneToE164 } from './phone'
import { assertNoProductionTestMode, isSmsDryRun, twilioEnvConfigured } from './test-mode'

type SmsKind = 'reminder' | 'receipt' | 'invite' | 'login' | 'referral'
export type SmsStatus = 'sent' | 'dry_run' | 'failed' | 'skipped_opt_out'

export type SendStudioSmsInput = {
  payload: Payload
  client: Pick<User, 'id' | 'phone' | 'smsOptIn' | 'smsOptedOutAt'>
  kind: SmsKind
  body: string
  skipStudioRateLimit?: boolean
  mediaUrl?: string
  fallbackBody?: string
  automatic?: boolean
}

export function isSmsConfigured(): boolean {
  return twilioEnvConfigured()
}

async function logSms(
  payload: Payload,
  data: {
    client?: string | number | null
    toPhone: string
    kind: SmsKind
    body: string
    status: SmsStatus
    providerSid?: string | null
    errorMessage?: string | null
    automatic?: boolean
  },
) {
  return payload.create({
    collection: 'sms-messages',
    overrideAccess: true,
    data: {
      client: data.client ? Number(data.client) : undefined,
      toPhone: data.toPhone,
      kind: data.kind,
      body: data.body,
      status: data.status,
      providerSid: data.providerSid || undefined,
      errorMessage: data.errorMessage || undefined,
      automatic: Boolean(data.automatic),
      sentAt: new Date().toISOString(),
    },
  })
}

async function recentCount(
  payload: Payload,
  where: Where,
): Promise<number> {
  const result = await payload.count({
    collection: 'sms-messages',
    overrideAccess: true,
    where,
  })
  return result.totalDocs
}

function requiredTwilioEnv(name: 'TWILIO_ACCOUNT_SID' | 'TWILIO_AUTH_TOKEN' | 'TWILIO_FROM_NUMBER') {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`${name} is required to send SMS.`)
  return value
}

function twilioClient() {
  return twilio(requiredTwilioEnv('TWILIO_ACCOUNT_SID'), requiredTwilioEnv('TWILIO_AUTH_TOKEN'))
}

async function createTwilioMessage(opts: {
  body: string
  toPhone: string
  mediaUrl?: string
}) {
  const payload: {
    body: string
    from: string
    to: string
    mediaUrl?: string[]
  } = {
    body: opts.body,
    from: requiredTwilioEnv('TWILIO_FROM_NUMBER'),
    to: opts.toPhone,
  }
  if (opts.mediaUrl) payload.mediaUrl = [opts.mediaUrl]
  return twilioClient().messages.create(payload)
}

export async function sendStudioSms(input: SendStudioSmsInput): Promise<{
  status: SmsStatus
  id?: string | number
  error?: string
}> {
  const toPhone = normalizePhoneToE164(input.client.phone) || input.client.phone || 'unknown'
  const mediaUrl = input.mediaUrl?.trim() || undefined
  const fallbackBody = input.fallbackBody || input.body
  let loggedBody = input.body

  if (!input.client.smsOptIn || input.client.smsOptedOutAt) {
    const logged = await logSms(input.payload, {
      client: input.client.id,
      toPhone,
      kind: input.kind,
      body: input.body,
      status: 'skipped_opt_out',
      errorMessage: 'Client has not opted in to SMS or has replied STOP.',
      automatic: input.automatic,
    })
    return { status: 'skipped_opt_out', id: logged.id }
  }

  if (!normalizePhoneToE164(input.client.phone)) {
    const logged = await logSms(input.payload, {
      client: input.client.id,
      toPhone,
      kind: input.kind,
      body: input.body,
      status: 'failed',
      errorMessage: 'Client phone number is missing or invalid.',
      automatic: input.automatic,
    })
    return { status: 'failed', id: logged.id, error: 'Invalid phone number' }
  }

  const windowStart = new Date(Date.now() - SMS_RATE_LIMIT_WINDOW_MS).toISOString()
  const dayStart = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const perClient = await recentCount(input.payload, {
    and: [
      { client: { equals: input.client.id } },
      { sentAt: { greater_than: windowStart } },
      { status: { in: ['sent', 'dry_run'] } },
    ],
  })
  const studioDay = await recentCount(input.payload, {
    and: [{ sentAt: { greater_than: dayStart } }, { status: { in: ['sent', 'dry_run'] } }],
  })

  if (
    !input.skipStudioRateLimit &&
    (perClient >= SMS_RATE_LIMIT_PER_CLIENT || studioDay >= SMS_DAILY_STUDIO_LIMIT)
  ) {
    const logged = await logSms(input.payload, {
      client: input.client.id,
      toPhone,
      kind: input.kind,
      body: input.body,
      status: 'failed',
      errorMessage: 'SMS rate limit reached. Try again later.',
      automatic: input.automatic,
    })
    return { status: 'failed', id: logged.id, error: 'Rate limited' }
  }

  assertNoProductionTestMode('SMS send')

  if (isSmsDryRun()) {
    console.info('[sms:dry-run]', { kind: input.kind, toPhone, body: input.body, mediaUrl })
    captureOutbound({
      channel: 'sms',
      to: toPhone,
      kind: input.kind,
      body: input.body,
      mediaUrl,
    })
    const logged = await logSms(input.payload, {
      client: input.client.id,
      toPhone,
      kind: input.kind,
      body: input.body,
      status: 'dry_run',
      automatic: input.automatic,
    })
    return { status: 'dry_run', id: logged.id }
  }

  if (!isSmsConfigured()) {
    const logged = await logSms(input.payload, {
      client: input.client.id,
      toPhone,
      kind: input.kind,
      body: input.body,
      status: 'failed',
      errorMessage: 'SMS is not configured.',
      automatic: input.automatic,
    })
    return { status: 'failed', id: logged.id, error: 'SMS is not configured.' }
  }

  try {
    let response
    try {
      response = await createTwilioMessage({
        body: input.body,
        toPhone,
        mediaUrl,
      })
    } catch (error) {
      if (!mediaUrl) throw error
      const mmsError = error instanceof Error ? error.message : 'Unknown MMS error.'
      console.error('[sms] MMS send failed, falling back to SMS', {
        kind: input.kind,
        toPhone,
        mediaUrl,
        error: mmsError,
      })
      response = await createTwilioMessage({
        body: fallbackBody,
        toPhone,
      })
      loggedBody = fallbackBody
    }
    const logged = await logSms(input.payload, {
      client: input.client.id,
      toPhone,
      kind: input.kind,
      body: loggedBody,
      status: 'sent',
      providerSid: response.sid ?? null,
      automatic: input.automatic,
    })
    return { status: 'sent', id: logged.id }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown SMS error.'
    const logged = await logSms(input.payload, {
      client: input.client.id,
      toPhone,
      kind: input.kind,
      body: input.body,
      status: 'failed',
      errorMessage: message,
      automatic: input.automatic,
    })
    return { status: 'failed', id: logged.id, error: message }
  }
}

async function updateSmsConsentForPhone(
  payload: Payload,
  fromPhone: string,
  data: { smsOptIn: boolean; smsOptedOutAt: string | null },
): Promise<number> {
  const normalized = normalizePhoneToE164(fromPhone)
  if (!normalized) return 0

  const users = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 50,
    where: {
      phone: { in: [normalized, fromPhone] },
    },
  })

  let updated = 0
  for (const user of users.docs) {
    await payload.update({
      collection: 'users',
      id: user.id,
      overrideAccess: true,
      context: { seed: true },
      data,
    })
    updated += 1
  }
  return updated
}

export async function optOutPhone(payload: Payload, fromPhone: string): Promise<number> {
  return updateSmsConsentForPhone(payload, fromPhone, {
    smsOptIn: false,
    smsOptedOutAt: new Date().toISOString(),
  })
}

export async function optInPhone(payload: Payload, fromPhone: string): Promise<number> {
  return updateSmsConsentForPhone(payload, fromPhone, {
    smsOptIn: true,
    smsOptedOutAt: null,
  })
}

export async function logTwimlReply(
  payload: Payload,
  data: {
    client: string | number
    toPhone: string
    kind: Extract<SmsKind, 'login' | 'receipt'>
    body: string
  },
) {
  return logSms(payload, { ...data, status: 'sent' })
}
