import { STUDIO_NAME } from './constants'
import { formatDateTime } from './analytics'
import { appUrl } from './invites'
import { clientGreeting, welcomeInviteMessage, type WelcomeInviteCopyOpts } from './invite-status'
import type { NamedPerson } from './names'
import { VENMO_HANDLE } from './venmo'

export function inviteSmsBody(inviteUrl?: string, opts: WelcomeInviteCopyOpts = {}): string {
  return welcomeInviteSmsBody({
    ...opts,
    loginUrl: opts.loginUrl || inviteUrl,
  })
}

export function welcomeInviteSmsBody(opts: WelcomeInviteCopyOpts = {}): string {
  return welcomeInviteMessage(opts)
}

export function inviteLinkReplySmsBody(person: NamedPerson = {}): string {
  return `${clientGreeting(person)} Here is your Leisel Rose sign-in link: ${appUrl('/login')} Sign in with this phone number. Tip: in Safari, tap Share and then Add to Home Screen.`
}

export function loginCodeSmsBody(code: string): string {
  return `Your ${STUDIO_NAME} sign-in code is ${code}. It expires in 10 minutes.\n\n@${'leiselrose.com'} #${code}`
}

export function reminderSmsBody(when: string | Date, person: NamedPerson = {}): string {
  return `${clientGreeting(person)} Just a reminder from ${STUDIO_NAME}: see you ${formatDateTime(when)} for your nail appointment. Reply STOP to opt out.`
}

export function referralAdminSmsBody(opts: {
  admin?: NamedPerson | null
  referrerName: string
  friendName: string
  studioUrl?: string | null
}): string {
  const studioUrl = String(opts.studioUrl || '').trim() || appUrl('/studio/clients')
  return `${clientGreeting(opts.admin)} ${opts.referrerName} referred ${opts.friendName} to Leisel Rose. Review it in Studio: ${studioUrl}`
}

export function receiptSmsBody(
  shareToken: string,
  title?: string | null,
  person: NamedPerson = {},
): string {
  const trimmedTitle = title?.trim()
  const setLabel = trimmedTitle ? `Your "${trimmedTitle}" set` : 'Your new set'
  return `${clientGreeting(person)} ${setLabel} from ${STUDIO_NAME} is ready. View your photos and receipt here: ${appUrl(`/receipt/${shareToken}`)} To pay, tap Pay with Venmo on your receipt or Venmo @${VENMO_HANDLE}. Love your nails? Share your friend invite link anytime from your page. Reply STOP to opt out.`
}

const STOP_KEYWORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT'] as const

export function isStopMessage(body: string | null | undefined): boolean {
  const normalized = (body || '').trim().toUpperCase()
  return STOP_KEYWORDS.includes(normalized as (typeof STOP_KEYWORDS)[number])
}

export function isTapHintReply(body: string): boolean {
  return /^\s*(ok|okay)[.!\s]*$/i.test(body)
}
