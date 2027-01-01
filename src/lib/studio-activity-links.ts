import type { StudioActivityItem, StudioActivityKind } from './studio-activity-types'
import { studioSmsLogHref, type StudioSmsKind } from './studio-sms-log'

export type StudioActivityLinkItem = Pick<StudioActivityItem, 'id' | 'kind'> &
  Partial<
    Pick<StudioActivityItem, 'clientId' | 'setId' | 'appointmentId' | 'smsMessageId' | 'smsKind' | 'href'>
  >

const STUDIO_ACTIVITY_ID_KINDS: Array<{ prefix: string; kind: StudioActivityKind }> = [
  { prefix: 'client-added', kind: 'client_added' },
  { prefix: 'invite-sent', kind: 'invite_sent' },
  { prefix: 'client-signed-in', kind: 'client_signed_in' },
  { prefix: 'appointment-scheduled', kind: 'appointment_scheduled' },
  { prefix: 'appointment-completed', kind: 'appointment_completed' },
  { prefix: 'reminder-sent', kind: 'reminder_sent' },
  { prefix: 'set-saved', kind: 'set_saved' },
]

function positiveId(value: unknown): number | null {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  if (!Number.isFinite(parsed) || parsed < 1) return null
  return Math.floor(parsed)
}

function idAfterPrefix(itemId: string, prefix: string): number | null {
  if (!itemId.startsWith(`${prefix}-`)) return null
  return positiveId(itemId.slice(prefix.length + 1))
}

function inferredKind(item: StudioActivityLinkItem): StudioActivityKind | null {
  if (item.kind) return item.kind
  if (idAfterPrefix(item.id, 'sms')) {
    return item.smsKind === 'invite' ? 'invite_sent' : 'reminder_sent'
  }
  for (const entry of STUDIO_ACTIVITY_ID_KINDS) {
    if (idAfterPrefix(item.id, entry.prefix)) return entry.kind
  }
  return null
}

function clientHref(item: StudioActivityLinkItem, prefix: string): string | null {
  const clientId = positiveId(item.clientId) ?? idAfterPrefix(item.id, prefix)
  return clientId ? `/studio/clients/${clientId}` : null
}

function smsHref(item: StudioActivityLinkItem, fallbackKind: StudioSmsKind): string | null {
  const smsMessageId = positiveId(item.smsMessageId) ?? idAfterPrefix(item.id, 'sms')
  if (!smsMessageId) return null
  const kind = item.smsKind || fallbackKind
  return studioSmsLogHref(1, { kind, id: String(smsMessageId) })
}

export const STUDIO_ACTIVITY_DESTINATIONS: Record<
  StudioActivityKind,
  (item: StudioActivityLinkItem) => string | null
> = {
  client_added: (item) => clientHref(item, 'client-added'),
  invite_sent: (item) => smsHref(item, 'invite') || clientHref(item, 'invite-sent'),
  client_signed_in: (item) => clientHref(item, 'client-signed-in'),
  reminder_sent: (item) => smsHref(item, 'reminder') || '/studio/appointments',
  appointment_scheduled: () => '/studio/appointments',
  appointment_completed: () => '/studio/appointments',
  set_saved: (item) => {
    const setId = positiveId(item.setId) ?? idAfterPrefix(item.id, 'set-saved')
    return setId ? `/studio/sets/${setId}` : null
  },
}

export function studioActivityHref(item: StudioActivityLinkItem): string | null {
  const kind = inferredKind(item)
  if (!kind) return null
  return STUDIO_ACTIVITY_DESTINATIONS[kind](item)
}
