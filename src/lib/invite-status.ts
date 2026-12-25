import type { User } from '@/payload-types'
import { isStaff } from './access'
import { formatShortDate } from './analytics'
import { isPlaceholderEmail, normalizePhoneToE164, visibleEmail } from './phone'

export const WELCOME_LOGIN_URL = 'https://leiselrose.com/login'

export type ClientInviteStatus = 'Not Invited' | 'Invited' | 'Active'

export function canClientSignIn(user: Pick<User, 'role' | 'accountEnabled'>): boolean {
  if (isStaff(user)) return true
  return user.accountEnabled === true
}

export function clientInviteStatus(
  user: Pick<User, 'accountEnabled' | 'welcomeSentAt' | 'inviteAcceptedAt' | 'firstSignedInAt'>,
): ClientInviteStatus {
  if (user.inviteAcceptedAt || user.firstSignedInAt) return 'Active'
  if (user.welcomeSentAt || user.accountEnabled) return 'Invited'
  return 'Not Invited'
}

export function clientInviteStatusLabel(
  user: Pick<
    User,
    'accountEnabled' | 'welcomeSentAt' | 'inviteAcceptedAt' | 'firstSignedInAt' | 'lastLoginAt'
  >,
): string {
  const signedInAt = user.firstSignedInAt || user.inviteAcceptedAt
  if (signedInAt) {
    const lastSeen = user.lastLoginAt || signedInAt
    return `Active · signed in ${formatShortDate(lastSeen)}`
  }
  if (user.welcomeSentAt) return `Invite sent ${formatShortDate(user.welcomeSentAt)}`
  if (user.accountEnabled) return 'Invite ready'
  return 'Not invited yet'
}

export function welcomeInviteMessage(opts: { phone?: string | null; email?: string | null }): string {
  const channel = normalizePhoneToE164(opts.phone)
    ? 'phone number'
    : visibleEmail(opts.email) || (!isPlaceholderEmail(opts.email) && opts.email)
      ? 'email address'
      : 'phone number or email'
  return [
    `Welcome to Leisel Rose! Sign in at ${WELCOME_LOGIN_URL} with your ${channel} and the 6-digit code we send you.`,
    'Tip: in Safari, tap Share, then Add to Home Screen.',
  ].join(' ')
}
