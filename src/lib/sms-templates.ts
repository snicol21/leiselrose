import { STUDIO_NAME } from './constants'
import { formatDateTime } from './analytics'
import { appUrl } from './invites'

export function inviteSmsBody(inviteUrl: string): string {
  return `${STUDIO_NAME}: you're invited to your private nail studio portal. Open this single-use link to set your password: ${inviteUrl} Reply STOP to opt out.`
}

export function reminderSmsBody(when: string | Date, plannedStyle?: string | null): string {
  const style = plannedStyle?.trim() ? ` for ${plannedStyle.trim()}` : ''
  return `${STUDIO_NAME} reminder: see you ${formatDateTime(when)}${style}. Reply STOP to opt out.`
}

export function receiptSmsBody(shareToken: string, title?: string | null): string {
  const setName = title?.trim() ? ` "${title.trim()}"` : ''
  return `${STUDIO_NAME}: your set${setName} is finished. Open your photo-card receipt: ${appUrl(`/receipt/${shareToken}`)} Reply STOP to opt out.`
}

export const STOP_KEYWORDS = ['STOP', 'STOPALL', 'UNSUBSCRIBE', 'CANCEL', 'END', 'QUIT'] as const

export function isStopMessage(body: string | null | undefined): boolean {
  const normalized = (body || '').trim().toUpperCase()
  return STOP_KEYWORDS.includes(normalized as (typeof STOP_KEYWORDS)[number])
}
