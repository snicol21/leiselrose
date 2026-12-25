import { formatDateTime } from './analytics'

export type StudioActivityKind =
  | 'client_added'
  | 'invite_sent'
  | 'client_signed_in'
  | 'reminder_sent'
  | 'appointment_scheduled'
  | 'appointment_completed'
  | 'set_saved'

export type StudioActivityItem = {
  id: string
  kind: StudioActivityKind
  title: string
  detail: string
  at: string
}

export type ActivityClient = {
  id: number
  displayName: string
  createdAt?: string | null
  welcomeSentAt?: string | null
  inviteAcceptedAt?: string | null
  firstSignedInAt?: string | null
}

export type ActivityAppointment = {
  id: number
  clientName: string
  scheduledFor: string
  createdAt?: string | null
  reminderSentAt?: string | null
  status: string
  updatedAt?: string | null
}

export type ActivitySet = {
  id: number
  title: string
  clientName?: string | null
  createdAt?: string | null
  completedAt?: string | null
}

export type ActivitySms = {
  id: number
  kind: string
  clientName?: string | null
  sentAt: string
  status: string
}

function pushItem(items: StudioActivityItem[], item: StudioActivityItem | null) {
  if (item?.at) items.push(item)
}

export function buildStudioActivity(input: {
  clients?: ActivityClient[]
  appointments?: ActivityAppointment[]
  sets?: ActivitySet[]
  messages?: ActivitySms[]
}): StudioActivityItem[] {
  const items: StudioActivityItem[] = []

  for (const client of input.clients || []) {
    pushItem(
      items,
      client.createdAt
        ? {
            id: `client-added-${client.id}`,
            kind: 'client_added',
            title: `Added ${client.displayName}`,
            detail: 'New client saved',
            at: client.createdAt,
          }
        : null,
    )
    pushItem(
      items,
      client.welcomeSentAt
        ? {
            id: `invite-sent-${client.id}`,
            kind: 'invite_sent',
            title: `Welcome invite sent to ${client.displayName}`,
            detail: 'Welcome invite sent',
            at: client.welcomeSentAt,
          }
        : null,
    )
    const signedInAt = client.firstSignedInAt || client.inviteAcceptedAt
    pushItem(
      items,
      signedInAt
        ? {
            id: `client-signed-in-${client.id}`,
            kind: 'client_signed_in',
            title: `${client.displayName} signed in for the first time`,
            detail: 'First sign-in',
            at: signedInAt,
          }
        : null,
    )
  }

  for (const appointment of input.appointments || []) {
    const scheduledAt = appointment.createdAt || appointment.scheduledFor
    pushItem(items, {
      id: `appointment-scheduled-${appointment.id}`,
      kind: 'appointment_scheduled',
      title: `Appointment scheduled for ${appointment.clientName}`,
      detail: formatDateTime(appointment.scheduledFor),
      at: scheduledAt,
    })
    pushItem(
      items,
      appointment.reminderSentAt
        ? {
            id: `reminder-sent-${appointment.id}`,
            kind: 'reminder_sent',
            title: `Reminder text sent to ${appointment.clientName}`,
            detail: formatDateTime(appointment.scheduledFor),
            at: appointment.reminderSentAt,
          }
        : null,
    )
    if (appointment.status === 'completed') {
      pushItem(items, {
        id: `appointment-completed-${appointment.id}`,
        kind: 'appointment_completed',
        title: `Appointment completed for ${appointment.clientName}`,
        detail: formatDateTime(appointment.scheduledFor),
        at: appointment.updatedAt || appointment.scheduledFor,
      })
    }
  }

  for (const set of input.sets || []) {
    const at = set.createdAt || set.completedAt
    pushItem(
      items,
      at
        ? {
            id: `set-saved-${set.id}`,
            kind: 'set_saved',
            title: `Saved ${set.title}`,
            detail: set.clientName ? `Set for ${set.clientName}` : 'Studio set saved',
            at,
          }
        : null,
    )
  }

  for (const message of input.messages || []) {
    if (message.kind !== 'invite' && message.kind !== 'reminder') continue
    if (message.status === 'failed') continue
    const who = message.clientName || 'a client'
    pushItem(items, {
      id: `sms-${message.id}`,
      kind: message.kind === 'invite' ? 'invite_sent' : 'reminder_sent',
      title:
        message.kind === 'invite' ? `Welcome text sent to ${who}` : `Reminder text sent to ${who}`,
      detail: message.status === 'dry_run' ? 'Logged only in test mode' : 'Text sent',
      at: message.sentAt,
    })
  }

  const seen = new Set<string>()
  return items
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .filter((item) => {
      const key = `${item.kind}:${item.title}:${item.at.slice(0, 16)}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}
