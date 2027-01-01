import { formatDate } from './analytics'
import { studioDayKey } from './studio-time'
import type { Appointment } from '@/payload-types'

export type LinkableSetOption = {
  id: number
  title: string
  notes: string
  completedAt: string
  clientId: number | null
  clientName: string | null
  appointmentId: number | null
  linkedAppointmentLabel: string | null
  photoUrl: string | null
  photoAlt: string | null
  photoBlurDataURL?: string | null
  photoDominantColor?: string | null
}

export type LinkedSetSummary = {
  id: number
  title: string
  completedAt: string
  photoUrl: string | null
  photoAlt: string | null
  photoBlurDataURL?: string | null
  photoDominantColor?: string | null
}

export type StudioAppointmentRecord = {
  id: number
  clientId: number
  clientName: string
  scheduledFor: string
  plannedStyle: string | null
  status: Appointment['status']
  reminderSentAt: string | null
  notes: string | null
  nailSet: LinkedSetSummary | null
}

export function isHistoricalAppointment(
  appointment: { scheduledFor: string; status: string },
  now: Date = new Date(),
): boolean {
  if (appointment.status === 'completed') return true
  if (appointment.status === 'canceled') return false
  const scheduled = new Date(appointment.scheduledFor)
  return !Number.isNaN(scheduled.getTime()) && scheduled.getTime() < now.getTime()
}

export function setMatchesQuery(set: LinkableSetOption, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    set.title,
    set.notes,
    set.clientName || 'unassigned',
    formatDate(set.completedAt),
    studioDayKey(set.completedAt) || '',
    set.linkedAppointmentLabel || '',
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

export function groupLinkableSets(
  sets: LinkableSetOption[],
  appointmentClientId: number,
  query = '',
): {
  unassigned: LinkableSetOption[]
  thisClient: LinkableSetOption[]
  otherClients: LinkableSetOption[]
} {
  const visible = sets.filter((set) => setMatchesQuery(set, query))
  return {
    unassigned: visible.filter((set) => set.clientId == null),
    thisClient: visible.filter((set) => set.clientId === appointmentClientId),
    otherClients: visible.filter((set) => set.clientId != null && set.clientId !== appointmentClientId),
  }
}
