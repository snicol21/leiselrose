export const REFERRAL_CODE_LENGTH = 8
export const REFERRAL_CODE_ALPHABET = '23456789abcdefghijkmnpqrstuvwxyz'

const REFERRAL_CODE_PATTERN = new RegExp(`^[${REFERRAL_CODE_ALPHABET}]{${REFERRAL_CODE_LENGTH}}$`)

export function normalizeReferralCode(value: unknown): string {
  return String(value || '')
    .trim()
    .toLowerCase()
}

export function isReferralCode(value: unknown): boolean {
  return REFERRAL_CODE_PATTERN.test(normalizeReferralCode(value))
}
