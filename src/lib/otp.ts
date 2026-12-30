import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_SENDS_PER_HOUR,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
} from './constants'
import { EMAIL_UNAVAILABLE_ERROR, isEmailConfigured, normalizeEmail, sendLoginCodeEmail } from './email'
import { appUrl } from './invites'
import { latestCapturedLoginCode } from './outbound-capture'
import { isPlaceholderEmail, normalizePhoneToE164 } from './phone'
import { canClientSignIn } from './invite-status'
import { recordSuccessfulLogin } from './login-activity'
import { sendStudioSms } from './sms'
import { persistClientSmsOptInUnlessStopped } from './sms-opt-in'
import { loginCodeSmsBody } from './sms-templates'
import { isEmailDryRun, isSmsDryRun } from './test-mode'

const dryRunCodes = new Map<string, string>()

const GENERIC_OTP_RESPONSE = {
  ok: true,
  message: 'If this number is on file, we sent a sign-in code.',
}

const GENERIC_EMAIL_OTP_RESPONSE = {
  ok: true,
  message: 'If this email is on file, we sent a sign-in code.',
}

export const OTP_MISMATCH_ERROR = "That code didn't match. Try again."

export function hashLoginCode(code: string): string {
  return createHash('sha256').update(code).digest('hex')
}

export function generateLoginCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, '0')
}

export function loginCodesMatch(code: string, hash: string | null | undefined): boolean {
  if (!code || !hash) return false
  const incoming = Buffer.from(hashLoginCode(code), 'hex')
  const stored = Buffer.from(hash, 'hex')
  if (incoming.length !== stored.length) return false
  return timingSafeEqual(incoming, stored)
}

export function getDryRunLoginCode(phone: string): string | null {
  if (!isSmsDryRun()) return null
  const normalized = normalizePhoneToE164(phone)
  if (!normalized) return null
  return dryRunCodes.get(normalized) || latestCapturedLoginCode(normalized)
}

async function findUserByPhone(payload: Payload, phone: string): Promise<User | null> {
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { phone: { equals: phone } },
  })
  return (result.docs[0] as User | undefined) ?? null
}

async function findUserByEmail(payload: Payload, email: string): Promise<User | null> {
  if (isPlaceholderEmail(email)) return null
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: email } },
  })
  return (result.docs[0] as User | undefined) ?? null
}

type LoginCodeChannel = 'phone' | 'email'

async function loginCodeSendState(payload: Payload, channel: LoginCodeChannel, value: string) {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const where = {
    and: [{ [channel]: { equals: value } }, { createdAt: { greater_than: hourAgo } }],
  }
  const recent = await payload.find({
    collection: 'login-codes',
    overrideAccess: true,
    limit: 1,
    sort: '-createdAt',
    where,
  })
  const hourCount = await payload.count({
    collection: 'login-codes',
    overrideAccess: true,
    where,
  })
  return { latest: recent.docs[0], hourCount: hourCount.totalDocs }
}

function loginCodeRateLimited(latest: { createdAt?: string | null } | undefined, hourCount: number) {
  if (latest?.createdAt && Date.now() - new Date(latest.createdAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
    return true
  }
  return hourCount >= OTP_MAX_SENDS_PER_HOUR
}

async function storeLoginCode(
  payload: Payload,
  clientId: number,
  channel: LoginCodeChannel,
  value: string,
  code: string,
) {
  await payload.create({
    collection: 'login-codes',
    overrideAccess: true,
    data: {
      [channel]: value,
      client: clientId,
      codeHash: hashLoginCode(code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS).toISOString(),
      attempts: 0,
    },
  })
}

async function verifyStoredLoginCode(
  payload: Payload,
  client: User,
  channel: LoginCodeChannel,
  value: string,
  rawCode: string,
) {
  const code = String(rawCode || '').replace(/\D/g, '')
  if (!value || code.length !== 6) {
    return { ok: false as const, error: 'Could not sign in.' }
  }

  const latest = await payload.find({
    collection: 'login-codes',
    overrideAccess: true,
    limit: 1,
    sort: '-createdAt',
    where: {
      and: [{ [channel]: { equals: value } }, { consumedAt: { exists: false } }],
    },
  })
  const record = latest.docs[0]
  if (!record) {
    return { ok: false as const, error: 'Could not sign in.' }
  }
  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    return { ok: false as const, error: 'That code has expired. Request a new one.' }
  }
  if ((record.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    return { ok: false as const, error: 'Too many attempts. Request a new code.' }
  }

  if (!loginCodesMatch(code, record.codeHash)) {
    await payload.update({
      collection: 'login-codes',
      id: record.id,
      overrideAccess: true,
      data: { attempts: (record.attempts || 0) + 1 },
    })
    return { ok: false as const, error: OTP_MISMATCH_ERROR }
  }

  await payload.update({
    collection: 'login-codes',
    id: record.id,
    overrideAccess: true,
    data: { consumedAt: new Date().toISOString() },
  })

  const signedIn = await recordSuccessfulLogin(payload, client)
  return { ok: true as const, user: signedIn }
}

export async function requestLoginCode(payload: Payload, rawPhone: string) {
  const phone = normalizePhoneToE164(rawPhone)
  if (!phone) {
    return { ...GENERIC_OTP_RESPONSE, sent: false, rateLimited: false }
  }

  const client = await findUserByPhone(payload, phone)
  if (!client || !canClientSignIn(client)) {
    return { ...GENERIC_OTP_RESPONSE, sent: false, rateLimited: false }
  }

  const sendState = await loginCodeSendState(payload, 'phone', phone)
  if (loginCodeRateLimited(sendState.latest, sendState.hourCount)) {
    return { ...GENERIC_OTP_RESPONSE, sent: false, rateLimited: true }
  }

  const code = generateLoginCode()
  await storeLoginCode(payload, client.id, 'phone', phone, code)

  if (isSmsDryRun()) {
    dryRunCodes.set(phone, code)
    console.info('[sms:otp-dry-run]', { toPhone: phone, code })
  }

  await sendStudioSms({
    payload,
    client: { ...client, smsOptIn: true, smsOptedOutAt: null },
    kind: 'login',
    body: loginCodeSmsBody(code),
    skipStudioRateLimit: true,
  })

  return { ...GENERIC_OTP_RESPONSE, sent: true, rateLimited: false }
}

export async function verifyLoginCode(payload: Payload, rawPhone: string, rawCode: string) {
  const phone = normalizePhoneToE164(rawPhone)
  if (!phone) {
    return { ok: false as const, error: 'Could not sign in.' }
  }

  const client = await findUserByPhone(payload, phone)
  if (!client || !canClientSignIn(client)) {
    return { ok: false as const, error: 'Could not sign in.' }
  }

  const verified = await verifyStoredLoginCode(payload, client, 'phone', phone, rawCode)
  if (!verified.ok) return verified
  await persistClientSmsOptInUnlessStopped(payload, verified.user)
  if (verified.user.smsOptedOutAt || verified.user.smsOptIn) return verified
  return { ok: true as const, user: { ...verified.user, smsOptIn: true } }
}

export async function requestEmailLoginCode(payload: Payload, rawEmail: string) {
  const email = normalizeEmail(rawEmail)
  if (!email) {
    return { ...GENERIC_EMAIL_OTP_RESPONSE, sent: false, rateLimited: false }
  }

  const client = await findUserByEmail(payload, email)
  if (!client || !canClientSignIn(client)) {
    return { ...GENERIC_EMAIL_OTP_RESPONSE, sent: false, rateLimited: false }
  }

  if (!isEmailConfigured()) {
    console.warn(
      '[email] RESEND_API_KEY is not set. Email sign-in codes cannot be sent. SMS login is unchanged.',
    )
    return {
      ok: false as const,
      sent: false,
      rateLimited: false,
      error: EMAIL_UNAVAILABLE_ERROR,
      message: EMAIL_UNAVAILABLE_ERROR,
    }
  }

  const sendState = await loginCodeSendState(payload, 'email', email)
  if (loginCodeRateLimited(sendState.latest, sendState.hourCount)) {
    return { ...GENERIC_EMAIL_OTP_RESPONSE, sent: false, rateLimited: true }
  }

  const code = generateLoginCode()
  await storeLoginCode(payload, client.id, 'email', email, code)

  if (isEmailDryRun()) {
    console.info('[email:otp-dry-run]', { toEmail: email, code })
  }

  const delivered = await sendLoginCodeEmail({ to: email, code })
  if (!delivered.ok) {
    return {
      ok: false as const,
      sent: false,
      rateLimited: false,
      error: delivered.error,
      message: delivered.error,
    }
  }

  return { ...GENERIC_EMAIL_OTP_RESPONSE, sent: true, rateLimited: false }
}

export async function verifyEmailLoginCode(payload: Payload, rawEmail: string, rawCode: string) {
  const email = normalizeEmail(rawEmail)
  if (!email) {
    return { ok: false as const, error: 'Could not sign in.' }
  }

  const client = await findUserByEmail(payload, email)
  if (!client || !canClientSignIn(client)) {
    return { ok: false as const, error: 'Could not sign in.' }
  }

  return verifyStoredLoginCode(payload, client, 'email', email, rawCode)
}

export function welcomeLoginUrl() {
  return appUrl('/login')
}
