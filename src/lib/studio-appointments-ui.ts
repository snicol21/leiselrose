export type GroupableAppointment = {
  scheduledFor: string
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

export function reminderButtonLabel(reminderSentAt?: string | null): string {
  return reminderSentAt ? 'Resend reminder' : 'Send reminder'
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
