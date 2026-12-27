import { randomInt } from 'node:crypto'
import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import {
  REFERRAL_CODE_ALPHABET,
  REFERRAL_CODE_LENGTH,
  isReferralCode,
  normalizeReferralCode,
} from './referral-code-format'

export { REFERRAL_CODE_ALPHABET, REFERRAL_CODE_LENGTH, isReferralCode } from './referral-code-format'

export function generateReferralCode(): string {
  let code = ''
  for (let index = 0; index < REFERRAL_CODE_LENGTH; index += 1) {
    code += REFERRAL_CODE_ALPHABET[randomInt(REFERRAL_CODE_ALPHABET.length)]
  }
  return code
}

export async function uniqueReferralCode(payload: Payload, attempts = 12): Promise<string> {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const referralCode = generateReferralCode()
    const existing = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      depth: 0,
      where: { referralCode: { equals: referralCode } },
    })
    if (!existing.totalDocs) return referralCode
  }
  throw new Error('Could not create a referral code.')
}

export async function ensureUserReferralCode(
  payload: Payload,
  user: Pick<User, 'id' | 'referralCode'>,
): Promise<string> {
  const current = normalizeReferralCode(user.referralCode)
  if (isReferralCode(current)) return current

  const referralCode = await uniqueReferralCode(payload)
  const updated = await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: { referralCode },
  })
  return normalizeReferralCode(updated.referralCode) || referralCode
}
