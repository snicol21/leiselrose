import type { User } from '@/payload-types'
import { isStaff } from './access'
import { formatShortDate } from './analytics'
import { appUrl } from './app-url'
import { getFirstName, type NamedPerson } from './names'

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

export type WelcomeInviteCopyOpts = NamedPerson & {
  loginUrl?: string | null
}

export function clientGreeting(person: NamedPerson | null | undefined = {}): string {
  const firstName = getFirstName(person)
  return firstName ? `Hi ${firstName}!` : 'Hi!'
}

function welcomeInviteLoginUrl(loginUrl?: string | null): string {
  const trimmed = String(loginUrl || '').trim()
  return trimmed || appUrl('/login')
}

export function welcomeInviteMessage(opts: WelcomeInviteCopyOpts = {}): string {
  const greeting = clientGreeting(opts)
  const loginUrl = welcomeInviteLoginUrl(opts.loginUrl)
  return `${greeting} Leisel invited you to her website Leisel Rose. See your nail sets, receipts, and friend invite link anytime at ${loginUrl} using this phone number. Tip: in Safari, tap Share and then Add to Home Screen. Reply STOP to opt out.`
}
