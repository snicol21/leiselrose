import { STUDIO_NAME } from './constants'
import { formatDateTime } from './analytics'
import { appUrl } from './invites'
import { welcomeInviteMessage, type WelcomeInviteCopyOpts } from './invite-status'

export function inviteSmsBody(inviteUrl: string, opts: WelcomeInviteCopyOpts = {}): string {
  return welcomeInviteSmsBody({ ...opts, loginUrl: inviteUrl })
}

export function welcomeInviteSmsBody(opts: WelcomeInviteCopyOpts = {}): string {
  return `${welcomeInviteMessage(opts)} Reply STOP to opt out.`
}

export function loginCodeSmsBody(code: string): string {
  return `Your ${STUDIO_NAME} sign-in code is ${code}. It expires in 10 minutes.\n\n@${'leiselrose.com'} #${code}`
}

export function reminderSmsBody(when: string | Date, plannedStyle?: string | null): string {
  const style = plannedStyle?.trim() ? ` for ${plannedStyle.trim()}` : ''
  return `${STUDIO_NAME} reminder: see you ${formatDateTime(when)}${style}. Reply STOP to opt out.`
}

export function receiptSmsBody(shareToken: string, title?: string | null): string {
  const setName = title?.trim() ? ` "${title.trim()}"` : ''
  return `${STUDIO_NAME}: your set${setName} is finished. Open your photo-card receipt: ${appUrl(`/receipt/${shareToken}`)} Reply STOP to opt out.`
}

const STOP_KEYWORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT'] as const

export function isStopMessage(body: string | null | undefined): boolean {
  const normalized = (body || '').trim().toUpperCase()
  return STOP_KEYWORDS.includes(normalized as (typeof STOP_KEYWORDS)[number])
}
