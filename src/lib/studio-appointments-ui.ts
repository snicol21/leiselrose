import { isSameLocalDay } from '@/lib/rose-draw'

export type GroupableAppointment = {
  scheduledFor: string
}

export type AppointmentDayGroup<T extends GroupableAppointment> = {
  key: string
  label: string
  appointments: T[]
}

export function toDatetimeLocalValue(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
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

function localDayKey(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'unknown'
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function appointmentRelativeDayLabel(value: string, now: Date = new Date()): string | null {
  if (isSameLocalDay(value, now)) return 'Today'
  const tomorrow = new Date(now)
  tomorrow.setDate(now.getDate() + 1)
  if (isSameLocalDay(value, tomorrow)) return 'Tomorrow'
  return null
}

export function formatAppointmentDayLabel(value: string, now: Date = new Date()): string {
  const relative = appointmentRelativeDayLabel(value, now)
  if (relative) return relative
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

export function formatAppointmentHeadline(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date)
  const monthDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date)
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(date)
  return `${weekday}, ${monthDay} · ${time}`
}

export function groupAppointmentsByLocalDay<T extends GroupableAppointment>(
  appointments: T[],
  now: Date = new Date(),
): AppointmentDayGroup<T>[] {
  const groups: AppointmentDayGroup<T>[] = []
  for (const appointment of appointments) {
    const key = localDayKey(appointment.scheduledFor)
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
