import { normalizeReferralCode } from './referral-code-format'
import { publicShareUrl } from './share'

export const REFERRAL_SHARE_TEXT =
  'I get my nails done by Leisel! Request an invite to her nail studio Leisel Rose here:'
export const REFERRAL_EXISTING_CLIENT_MESSAGE =
  "Looks like you're already on Leisel's client list! Try signing in at /login."
export const REFERRAL_INACTIVE_LINK_MESSAGE = "This invite link isn't active"
export const REFERRAL_SENT_MESSAGE =
  'Request sent! Leisel will review your referral and text you an invite once approved.'
export const REFERRAL_INVITE_DESCRIPTION = "Request a spot on Leisel's private nail client list."
export const REFERRAL_INVITE_SUBTITLE = "Request a spot on Leisel's private client list"

export function referralInviteTitle(firstName: string): string {
  return `${firstName} invited you to Leisel Rose`
}

export function referralInviteEyebrow(firstName: string): string {
  return `PERSONAL INVITE FROM ${firstName.toUpperCase()}`
}

export type PendingReferralCard = {
  id: number
  firstName: string
  lastName?: string | null
  phone: string
  note?: string | null
  referrerName: string
  createdAt: string
}

function referralPath(code: string): string {
  return `/refer/${normalizeReferralCode(code)}`
}

export function referralShareUrl(code: string, origin?: string): string {
  return publicShareUrl(referralPath(code), origin)
}

export function referredCountLabel(count: number): string | null {
  if (count <= 0) return null
  return count === 1 ? 'Referred 1 client' : `Referred ${count} clients`
}
