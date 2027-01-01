import {
  addStudioDays,
  isSameStudioDay,
  parseStudioInstant,
  STUDIO_TZ,
  studioDayKey,
  studioToday,
  studioWeekdayDateTimeParts,
  toStudioDatetimeLocalValue,
} from '@/lib/studio-time'

export type GroupableAppointment = {
  scheduledFor: string
}

export type AppointmentDayGroup<T extends GroupableAppointment> = {
  key: string
  label: string
  appointments: T[]
}

export function toDatetimeLocalValue(iso: string): string {
  return toStudioDatetimeLocalValue(iso)
}

export function groupAppointmentsByTime<T extends GroupableAppointment>(
  appointments: T[],
  now: Date = new Date(),
): { upcoming: T[]; past: T[] } {
  const upcoming: T[] = []
  const past: T[] = []
  const nowMs = now.getTime()

  for (const appointment of appointments) {
    const time = new Date(appointment.scheduledFor).getTime()
    if (!Number.isNaN(time) && time >= nowMs) upcoming.push(appointment)
    else past.push(appointment)
  }

  upcoming.sort((a, b) => new Date(a.scheduledFor).getTime() - new Date(b.scheduledFor).getTime())
  past.sort((a, b) => new Date(b.scheduledFor).getTime() - new Date(a.scheduledFor).getTime())
  return { upcoming, past }
}

export function appointmentRelativeDayLabel(value: string, now: Date = new Date()): string | null {
  if (isSameStudioDay(value, now)) return 'Today'
  const tomorrow = addStudioDays(studioToday(now), 1)
  if (tomorrow && studioDayKey(value) === tomorrow) return 'Tomorrow'
  return null
}

export function formatAppointmentDayLabel(value: string, now: Date = new Date()): string {
  const relative = appointmentRelativeDayLabel(value, now)
  if (relative) return relative
  const date = parseStudioInstant(value)
  if (!date) return ''
  return new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TZ,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatAppointmentHeadline(value: string): string {
  const parts = studioWeekdayDateTimeParts(value)
  if (!parts) return ''
  return `${parts.weekday}, ${parts.monthDay} · ${parts.time}`
}

export function groupAppointmentsByLocalDay<T extends GroupableAppointment>(
  appointments: T[],
  now: Date = new Date(),
): AppointmentDayGroup<T>[] {
  const groups: AppointmentDayGroup<T>[] = []
  for (const appointment of appointments) {
    const key = studioDayKey(appointment.scheduledFor) || 'unknown'
    const current = groups[groups.length - 1]
    if (current && current.key === key) {
      current.appointments.push(appointment)
      continue
    }
    groups.push({
      key,
      label: formatAppointmentDayLabel(appointment.scheduledFor, now),
      appointments: [appointment],
    })
  }
  return groups
}

export function appointmentMatchesQuery(
  appointment: { clientName: string; plannedStyle?: string | null; notes?: string | null },
  query: string,
): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return [appointment.clientName, appointment.plannedStyle, appointment.notes]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
    .includes(needle)
}

export function studioClientHistoryHref(clientId: number | null | undefined): string | null {
  if (typeof clientId !== 'number' || !Number.isFinite(clientId) || clientId <= 0) return null
  return `/studio/clients/${clientId}`
}
