import {
  addStudioDays,
  parseStudioInstant,
  studioDateParts,
  studioDayKey,
  studioWallTimeUtc,
  studioWeekdayDateTimeParts,
} from '@/lib/studio-time'

const REMINDER_LEAD_MS = 24 * 60 * 60 * 1000
export const REMINDER_MIN_LEAD_MS = 2 * 60 * 60 * 1000
const REMINDER_QUIET_START_HOUR = 20
const REMINDER_QUIET_END_HOUR = 9
export const REMINDER_LOOKAHEAD_MS = 48 * 60 * 60 * 1000

export type ReminderAppointment = {
  status: string
  scheduledFor: string
  reminderSentAt?: string | null
}

function parseDate(value: string | Date): Date | null {
  return parseStudioInstant(value)
}

export function isReminderQuietHours(now: Date): boolean {
  const parts = studioDateParts(now)
  if (!parts) return false
  return parts.hour >= REMINDER_QUIET_START_HOUR || parts.hour < REMINDER_QUIET_END_HOUR
}

function nextQuietHoursEnd(from: Date): Date {
  const parts = studioDateParts(from)
  if (!parts) return from
  if (parts.hour < REMINDER_QUIET_END_HOUR) {
    return studioWallTimeUtc(parts.year, parts.month, parts.day, REMINDER_QUIET_END_HOUR, 0)
  }
  const today = studioDayKey(from)
  const tomorrow = today ? addStudioDays(today, 1) : null
  const nextParts = tomorrow ? studioDateParts(`${tomorrow}T12:00:00`) : null
  if (!nextParts) return studioWallTimeUtc(parts.year, parts.month, parts.day + 1, REMINDER_QUIET_END_HOUR, 0)
  return studioWallTimeUtc(nextParts.year, nextParts.month, nextParts.day, REMINDER_QUIET_END_HOUR, 0)
}

export function automaticReminderSendAt(scheduledFor: string | Date): Date | null {
  const scheduled = parseDate(scheduledFor)
  if (!scheduled) return null
  const earliest = new Date(scheduled.getTime() - REMINDER_LEAD_MS)
  if (!isReminderQuietHours(earliest)) return earliest
  return nextQuietHoursEnd(earliest)
}

export function formatReminderClock(value: string | Date): string {
  const parts = studioWeekdayDateTimeParts(value)
  if (!parts) return ''
  return `${parts.weekday}, ${parts.monthDay} at ${parts.time}`
}

export function isAutomaticReminderDue(
  appointment: ReminderAppointment,
  now: Date = new Date(),
): boolean {
  if (appointment.status !== 'scheduled') return false
  if (appointment.reminderSentAt) return false
  const scheduled = parseDate(appointment.scheduledFor)
  if (!scheduled) return false
  if (scheduled.getTime() <= now.getTime()) return false
  if (scheduled.getTime() - now.getTime() < REMINDER_MIN_LEAD_MS) return false
  if (isReminderQuietHours(now)) return false
  const sendAt = automaticReminderSendAt(scheduled)
  if (!sendAt) return false
  return now.getTime() >= sendAt.getTime()
}

export function showManualReminderButton(
  appointment: ReminderAppointment,
  now: Date = new Date(),
): boolean {
  if (appointment.status === 'canceled' || appointment.status === 'completed') return false
  if (appointment.reminderSentAt) return false
  const scheduled = parseDate(appointment.scheduledFor)
  if (!scheduled) return false
  if (scheduled.getTime() <= now.getTime()) return false
  return scheduled.getTime() - now.getTime() <= REMINDER_LEAD_MS
}

export function appointmentReminderStatusLine(
  appointment: ReminderAppointment,
  now: Date = new Date(),
): string | null {
  if (appointment.status === 'canceled') return null
  if (appointment.reminderSentAt) {
    return `Reminder sent ${formatReminderClock(appointment.reminderSentAt)}`
  }
  const scheduled = parseDate(appointment.scheduledFor)
  if (!scheduled || scheduled.getTime() <= now.getTime()) return null
  if (appointment.status !== 'scheduled') return null
  const sendAt = automaticReminderSendAt(scheduled)
  if (!sendAt) return null
  return `Reminder sends ${formatReminderClock(sendAt)}`
}

export function automaticReminderSendsAllowed(): boolean {
  return process.env.VERCEL_ENV === 'production'
}
