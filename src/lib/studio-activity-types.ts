import type { StudioSmsKind } from './studio-sms-log'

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
  href?: string | null
  clientId?: number | null
  setId?: number | null
  appointmentId?: number | null
  smsMessageId?: number | null
  smsKind?: StudioSmsKind | null
}
