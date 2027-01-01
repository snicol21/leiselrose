const REMINDER_TIME_ZONE = 'America/Denver'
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

type DenverParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

function denverParts(date: Date): DenverParts {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: REMINDER_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value || '0')
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  }
}

function denverWallTimeUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0)
  const asDenver = denverParts(new Date(utcGuess))
  const denverAsUtc = Date.UTC(
    asDenver.year,
    asDenver.month - 1,
    asDenver.day,
    asDenver.hour,
    asDenver.minute,
    asDenver.second,
  )
  return new Date(utcGuess - (denverAsUtc - utcGuess))
}

function parseDate(value: string | Date): Date | null {
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function isReminderQuietHours(now: Date): boolean {
  const hour = denverParts(now).hour
  return hour >= REMINDER_QUIET_START_HOUR || hour < REMINDER_QUIET_END_HOUR
}

function nextQuietHoursEnd(from: Date): Date {
  const parts = denverParts(from)
  if (parts.hour < REMINDER_QUIET_END_HOUR) {
    return denverWallTimeUtc(parts.year, parts.month, parts.day, REMINDER_QUIET_END_HOUR, 0)
  }
  const nextDay = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + 1))
  return denverWallTimeUtc(
    nextDay.getUTCFullYear(),
    nextDay.getUTCMonth() + 1,
    nextDay.getUTCDate(),
    REMINDER_QUIET_END_HOUR,
    0,
  )
}

export function automaticReminderSendAt(scheduledFor: string | Date): Date | null {
  const scheduled = parseDate(scheduledFor)
  if (!scheduled) return null
  const earliest = new Date(scheduled.getTime() - REMINDER_LEAD_MS)
  if (!isReminderQuietHours(earliest)) return earliest
  return nextQuietHoursEnd(earliest)
}

export function formatReminderClock(value: string | Date): string {
  const date = parseDate(value)
  if (!date) return ''
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: REMINDER_TIME_ZONE,
    weekday: 'short',
  }).format(date)
  const monthDay = new Intl.DateTimeFormat('en-US', {
    timeZone: REMINDER_TIME_ZONE,
    month: 'short',
    day: 'numeric',
  }).format(date)
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: REMINDER_TIME_ZONE,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
  return `${weekday}, ${monthDay} at ${time}`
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
