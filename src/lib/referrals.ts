import { randomBytes } from 'node:crypto'
import type { Payload } from 'payload'
import type { Referral, User } from '@/payload-types'
import { appUrl } from './app-url'
import { REFERRAL_NOTE_MAX_LENGTH } from './constants'
import { composeFullName, getFirstName, getFullName } from './names'
import { normalizePhoneToE164, placeholderEmailForPhone } from './phone'
import { ensureUserReferralCode } from './referral-code'
import { isReferralCode, normalizeReferralCode } from './referral-code-format'
import {
  REFERRAL_EXISTING_CLIENT_MESSAGE,
  REFERRAL_INACTIVE_LINK_MESSAGE,
  REFERRAL_SENT_MESSAGE,
  type PendingReferralCard,
} from './referral-share'
import { getPayloadClient } from './payload'
import { sendStudioSms } from './sms'
import { referralAdminSmsBody } from './sms-templates'
import { enableAndSendWelcomeInvite } from './welcome'

export const REFERRAL_MAX_PENDING_PER_REFERRER = 5
export const REFERRAL_IP_BURST_LIMIT = 5
const REFERRAL_IP_WINDOW_MS = 10 * 60 * 1000
export { REFERRAL_EXISTING_CLIENT_MESSAGE, REFERRAL_SENT_MESSAGE } from './referral-share'

const ipHits = new Map<string, number[]>()

export type ReferralSubmissionInput = {
  code?: unknown
  firstName?: unknown
  lastName?: unknown
  phone?: unknown
  note?: unknown
  website?: unknown
}

export type ParsedReferralSubmission = {
  code: string
  firstName: string
  lastName: string | null
  phone: string
  note: string | null
  honeypot: boolean
}

export type ReferralActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string; status: number }

function collapse(value: unknown): string {
  return String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
}

function honeypotTriggered(value: unknown): boolean {
  return Boolean(collapse(value))
}

export function parseReferralSubmission(
  input: ReferralSubmissionInput,
): { ok: true; data: ParsedReferralSubmission } | { ok: false; error: string } {
  const honeypot = honeypotTriggered(input.website)
  const code = normalizeReferralCode(input.code)
  const firstName = collapse(input.firstName)
  const lastName = collapse(input.lastName) || null
  const phone = normalizePhoneToE164(collapse(input.phone))
  const note = collapse(input.note) || null

  if (honeypot) {
    return {
      ok: true,
      data: {
        code,
        firstName: firstName || 'Friend',
        lastName,
        phone: phone || '+10000000000',
        note,
        honeypot: true,
      },
    }
  }

  if (!isReferralCode(code)) return { ok: false, error: REFERRAL_INACTIVE_LINK_MESSAGE }
  if (!firstName) return { ok: false, error: 'First name is required.' }
  if (!phone) return { ok: false, error: 'Enter a valid phone number.' }
  if (note && note.length > REFERRAL_NOTE_MAX_LENGTH) {
    return { ok: false, error: 'Keep the note under 240 characters.' }
  }

  return {
    ok: true,
    data: { code, firstName, lastName, phone, note, honeypot: false },
  }
}

export function allowReferralIp(ip: string, now = Date.now()): boolean {
  const key = ip.trim() || 'unknown'
  const windowStart = now - REFERRAL_IP_WINDOW_MS
  const recent = (ipHits.get(key) || []).filter((stamp) => stamp > windowStart)
  if (recent.length >= REFERRAL_IP_BURST_LIMIT) {
    ipHits.set(key, recent)
    return false
  }
  recent.push(now)
  ipHits.set(key, recent)
  return true
}

export function resetReferralIpLimits() {
  ipHits.clear()
}

export function clientIpFromHeaders(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0]?.trim() || 'unknown'
  return headers.get('x-real-ip')?.trim() || 'unknown'
}

function relationshipId(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value && typeof value === 'object' && 'id' in value) {
    const id = Number((value as { id: unknown }).id)
    return Number.isFinite(id) ? id : null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export async function loadReferralInvite(code: string): Promise<{
  firstName: string
  active: boolean
}> {
  const payload = await getPayloadClient()
  const referrer = await findReferrerByCode(payload, code)
  const firstName = referrer ? getFirstName(referrer) : ''
  return { firstName, active: Boolean(referrer && firstName) }
}

export async function findReferrerByCode(payload: Payload, code: string): Promise<User | null> {
  const referralCode = normalizeReferralCode(code)
  if (!isReferralCode(referralCode)) return null
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    depth: 0,
    where: { referralCode: { equals: referralCode } },
  })
  return (result.docs[0] as User | undefined) ?? null
}

async function findUserByPhone(payload: Payload, phone: string): Promise<User | null> {
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    depth: 0,
    where: { phone: { equals: phone } },
  })
  return (result.docs[0] as User | undefined) ?? null
}

async function findPendingReferralByPhone(payload: Payload, phone: string): Promise<Referral | null> {
  const result = await payload.find({
    collection: 'referrals',
    overrideAccess: true,
    limit: 1,
    depth: 0,
    where: {
      and: [{ phone: { equals: phone } }, { status: { equals: 'pending' } }],
    },
  })
  return (result.docs[0] as Referral | undefined) ?? null
}

async function countPendingReferrals(payload: Payload, referrerId: number): Promise<number> {
  const result = await payload.count({
    collection: 'referrals',
    overrideAccess: true,
    where: {
      and: [{ referrer: { equals: referrerId } }, { status: { equals: 'pending' } }],
    },
  })
  return result.totalDocs
}

async function notifyAdminsOfReferral(opts: {
  payload: Payload
  referrer: User
  friendName: string
}) {
  const admins = await opts.payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 20,
    depth: 0,
    where: { role: { equals: 'admin' } },
  })

  const studioUrl = appUrl('/studio/clients')
  const referrerName = getFullName(opts.referrer) || getFirstName(opts.referrer) || 'A client'

  for (const admin of admins.docs as User[]) {
    const phone = normalizePhoneToE164(admin.phone)
    if (!phone || admin.smsOptedOutAt) continue
    try {
      await sendStudioSms({
        payload: opts.payload,
        client: {
          id: admin.id,
          phone,
          smsOptIn: true,
          smsOptedOutAt: admin.smsOptedOutAt,
        },
        kind: 'referral',
        body: referralAdminSmsBody({
          admin,
          referrerName,
          friendName: opts.friendName,
          studioUrl,
        }),
        skipStudioRateLimit: true,
      })
    } catch (error) {
      console.error('[referral:sms]', error instanceof Error ? error.message : error)
    }
  }
}

export async function submitReferral(opts: {
  payload: Payload
  input: ReferralSubmissionInput
  ip: string
}): Promise<ReferralActionResult> {
  const parsed = parseReferralSubmission(opts.input)
  if (!parsed.ok) return { ok: false, error: parsed.error, status: 400 }
  if (parsed.data.honeypot) return { ok: true, message: REFERRAL_SENT_MESSAGE }

  if (!allowReferralIp(opts.ip)) {
    return { ok: false, error: 'Please wait a bit before sending another request.', status: 429 }
  }

  const referrer = await findReferrerByCode(opts.payload, parsed.data.code)
  if (!referrer) return { ok: false, error: REFERRAL_INACTIVE_LINK_MESSAGE, status: 404 }

  if (await findUserByPhone(opts.payload, parsed.data.phone)) {
    return { ok: false, error: REFERRAL_EXISTING_CLIENT_MESSAGE, status: 409 }
  }

  if (await findPendingReferralByPhone(opts.payload, parsed.data.phone)) {
    return {
      ok: false,
      error: 'That phone number already has a pending invite request.',
      status: 409,
    }
  }

  if ((await countPendingReferrals(opts.payload, referrer.id)) >= REFERRAL_MAX_PENDING_PER_REFERRER) {
    return {
      ok: false,
      error: 'This invite link is taking a short break. Try again later.',
      status: 429,
    }
  }

  const friendName = composeFullName(parsed.data.firstName, parsed.data.lastName)
  await opts.payload.create({
    collection: 'referrals',
    overrideAccess: true,
    data: {
      referrer: referrer.id,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      phone: parsed.data.phone,
      note: parsed.data.note,
      status: 'pending',
    },
  })

  try {
    await notifyAdminsOfReferral({
      payload: opts.payload,
      referrer,
      friendName,
    })
  } catch (error) {
    console.error('[referral:notify]', error instanceof Error ? error.message : error)
  }

  return { ok: true, message: REFERRAL_SENT_MESSAGE }
}

async function loadReferral(payload: Payload, id: string | number): Promise<Referral | null> {
  try {
    return (await payload.findByID({
      collection: 'referrals',
      id,
      overrideAccess: true,
      depth: 0,
    })) as Referral
  } catch {
    return null
  }
}

async function loadPendingReferral(
  payload: Payload,
  id: string | number,
): Promise<{ referral: Referral } | { ok: false; error: string; status: number }> {
  const referral = await loadReferral(payload, id)
  if (!referral) return { ok: false, error: 'Referral not found.', status: 404 }
  if (referral.status !== 'pending') {
    return { ok: false, error: 'That referral has already been reviewed.', status: 409 }
  }
  return { referral }
}

export async function approveReferral(opts: {
  payload: Payload
  referralId: string | number
  reviewer: User
}): Promise<
  | { ok: true; client: User; message: string }
  | { ok: false; error: string; status: number }
> {
  const pending = await loadPendingReferral(opts.payload, opts.referralId)
  if (!('referral' in pending)) return pending
  const referral = pending.referral

  const phone = normalizePhoneToE164(referral.phone)
  if (!phone) return { ok: false, error: 'Enter a valid phone number.', status: 400 }
  if (await findUserByPhone(opts.payload, phone)) {
    return { ok: false, error: 'That phone number is already on file.', status: 409 }
  }

  const referrerId = relationshipId(referral.referrer)
  const firstName = collapse(referral.firstName)
  const lastName = collapse(referral.lastName) || null
  if (!firstName) return { ok: false, error: 'First name is required.', status: 400 }

  const created = (await opts.payload.create({
    collection: 'users',
    overrideAccess: true,
    data: {
      firstName,
      lastName,
      displayName: composeFullName(firstName, lastName),
      email: placeholderEmailForPhone(phone),
      password: randomBytes(18).toString('base64url'),
      role: 'client',
      phone,
      smsOptIn: true,
      accountEnabled: true,
      referredBy: referrerId || undefined,
    },
  })) as User

  await ensureUserReferralCode(opts.payload, created)

  const welcome = await enableAndSendWelcomeInvite({
    payload: opts.payload,
    client: { ...created, phone, smsOptIn: true, accountEnabled: true },
  })

  await opts.payload.update({
    collection: 'referrals',
    id: referral.id,
    overrideAccess: true,
    data: {
      status: 'approved',
      createdClient: created.id,
      reviewedBy: opts.reviewer.id,
      reviewedAt: new Date().toISOString(),
    },
  })

  return {
    ok: true,
    client: created,
    message: welcome.note || `Welcome text sent to ${composeFullName(firstName, lastName)}`,
  }
}

export async function declineReferral(opts: {
  payload: Payload
  referralId: string | number
  reviewer: User
}): Promise<ReferralActionResult> {
  const pending = await loadPendingReferral(opts.payload, opts.referralId)
  if (!('referral' in pending)) return pending
  const referral = pending.referral

  await opts.payload.update({
    collection: 'referrals',
    id: referral.id,
    overrideAccess: true,
    data: {
      status: 'declined',
      reviewedBy: opts.reviewer.id,
      reviewedAt: new Date().toISOString(),
    },
  })

  return { ok: true, message: 'Referral declined.' }
}

export async function listPendingReferrals(payload: Payload): Promise<PendingReferralCard[]> {
  const result = await payload.find({
    collection: 'referrals',
    overrideAccess: true,
    depth: 1,
    limit: 50,
    sort: '-createdAt',
    where: { status: { equals: 'pending' } },
  })

  return (result.docs as Referral[]).map((referral) => {
    const referrer = typeof referral.referrer === 'object' && referral.referrer ? referral.referrer : null
    return {
      id: referral.id,
      firstName: referral.firstName,
      lastName: referral.lastName,
      phone: referral.phone,
      note: referral.note,
      referrerName: (referrer && (getFullName(referrer) || referrer.displayName)) || 'A client',
      createdAt: referral.createdAt,
    }
  })
}

export async function approvedReferralCounts(
  payload: Payload,
): Promise<Map<number, number>> {
  const result = await payload.find({
    collection: 'referrals',
    overrideAccess: true,
    depth: 0,
    limit: 500,
    where: { status: { equals: 'approved' } },
  })
  const counts = new Map<number, number>()
  for (const referral of result.docs as Referral[]) {
    const referrerId = relationshipId(referral.referrer)
    if (!referrerId) continue
    counts.set(referrerId, (counts.get(referrerId) || 0) + 1)
  }
  return counts
}

export function referredByName(user: Pick<User, 'referredBy'>): string | null {
  const referredBy = user.referredBy
  if (!referredBy || typeof referredBy !== 'object') return null
  return getFullName(referredBy) || referredBy.displayName || null
}
