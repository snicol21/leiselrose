export const STUDIO_TZ = 'America/Denver'

export type StudioDateParts = {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/
const DATE_TIME_LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/
const MONTH_KEY = /^(\d{4})-(\d{2})$/

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function readPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  return Number(parts.find((part) => part.type === type)?.value || '0')
}

export function studioDateParts(value: string | Date): StudioDateParts | null {
  const date = parseStudioInstant(value)
  if (!date) return null
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: STUDIO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const hour = readPart(parts, 'hour')
  return {
    year: readPart(parts, 'year'),
    month: readPart(parts, 'month'),
    day: readPart(parts, 'day'),
    hour: hour === 24 ? 0 : hour,
    minute: readPart(parts, 'minute'),
    second: readPart(parts, 'second'),
  }
}

export function studioWallTimeUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second = 0,
): Date {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second)
  const first = studioDateParts(new Date(utcGuess))
  if (!first) return new Date(utcGuess)
  const firstAsUtc = Date.UTC(first.year, first.month - 1, first.day, first.hour, first.minute, first.second)
  const adjusted = new Date(utcGuess - (firstAsUtc - utcGuess))
  const secondPass = studioDateParts(adjusted)
  if (!secondPass) return adjusted
  const secondAsUtc = Date.UTC(
    secondPass.year,
    secondPass.month - 1,
    secondPass.day,
    secondPass.hour,
    secondPass.minute,
    secondPass.second,
  )
  if (secondAsUtc === Date.UTC(year, month - 1, day, hour, minute, second)) return adjusted
  return new Date(adjusted.getTime() - (secondAsUtc - Date.UTC(year, month - 1, day, hour, minute, second)))
}

export function parseStudioInstant(value: string | Date): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const trimmed = value.trim()
  if (!trimmed) return null
  const dateOnly = DATE_ONLY.exec(trimmed)
  if (dateOnly) {
    return studioWallTimeUtc(Number(dateOnly[1]), Number(dateOnly[2]), Number(dateOnly[3]), 12, 0, 0)
  }
  const local = DATE_TIME_LOCAL.exec(trimmed)
  if (local) {
    return studioWallTimeUtc(
      Number(local[1]),
      Number(local[2]),
      Number(local[3]),
      Number(local[4]),
      Number(local[5]),
      Number(local[6] || '0'),
    )
  }
  const date = new Date(trimmed)
  return Number.isNaN(date.getTime()) ? null : date
}

function calendarDayUtc(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day))
}

export function addStudioDays(dayKey: string, days: number): string | null {
  const match = DATE_ONLY.exec(dayKey)
  if (!match) return null
  const next = calendarDayUtc(Number(match[1]), Number(match[2]), Number(match[3]) + days)
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`
}

export function studioDayKey(value: string | Date): string | null {
  const parts = studioDateParts(value)
  if (!parts) return null
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`
}

export function studioMonthKey(value: string | Date): string | null {
  const parts = studioDateParts(value)
  if (!parts) return null
  return `${parts.year}-${pad(parts.month)}`
}

export function studioYear(value: string | Date = new Date()): number | null {
  const parts = studioDateParts(value)
  return parts ? parts.year : null
}

export function studioToday(now: Date = new Date()): string {
  return studioDayKey(now) || ''
}

export function isSameStudioDay(value: string | Date, now: string | Date = new Date()): boolean {
  const left = studioDayKey(value)
  const right = studioDayKey(now)
  return Boolean(left && right && left === right)
}

export function studioStartOfDay(now: Date = new Date()): Date | null {
  const parts = studioDateParts(now)
  if (!parts) return null
  return studioWallTimeUtc(parts.year, parts.month, parts.day, 0, 0, 0)
}

export function studioEndOfDay(now: Date = new Date()): Date | null {
  const today = studioDayKey(now)
  if (!today) return null
  const tomorrow = addStudioDays(today, 1)
  if (!tomorrow) return null
  const match = DATE_ONLY.exec(tomorrow)
  if (!match) return null
  return studioWallTimeUtc(Number(match[1]), Number(match[2]), Number(match[3]), 0, 0, 0)
}

export function studioStartOfMonth(now: Date = new Date()): Date | null {
  const parts = studioDateParts(now)
  if (!parts) return null
  return studioWallTimeUtc(parts.year, parts.month, 1, 0, 0, 0)
}

export function studioEndOfMonth(now: Date = new Date()): Date | null {
  const parts = studioDateParts(now)
  if (!parts) return null
  const nextMonth = parts.month === 12 ? 1 : parts.month + 1
  const nextYear = parts.month === 12 ? parts.year + 1 : parts.year
  return studioWallTimeUtc(nextYear, nextMonth, 1, 0, 0, 0)
}

export function studioStartOfYear(now: Date = new Date()): Date | null {
  const parts = studioDateParts(now)
  if (!parts) return null
  return studioWallTimeUtc(parts.year, 1, 1, 0, 0, 0)
}

export function studioEndOfYear(now: Date = new Date()): Date | null {
  const parts = studioDateParts(now)
  if (!parts) return null
  return studioWallTimeUtc(parts.year + 1, 1, 1, 0, 0, 0)
}

export function studioMonthRange(monthKeyValue: string): { start: string; end: string } | null {
  const match = MONTH_KEY.exec(monthKeyValue)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  const start = studioWallTimeUtc(year, month, 1, 0, 0, 0)
  const endMonth = month === 12 ? 1 : month + 1
  const endYear = month === 12 ? year + 1 : year
  const end = studioWallTimeUtc(endYear, endMonth, 1, 0, 0, 0)
  return { start: start.toISOString(), end: end.toISOString() }
}

export function toStudioDatetimeLocalValue(value: string | Date): string {
  const parts = studioDateParts(value)
  if (!parts) return ''
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`
}

export function studioWeekdayDateTimeParts(value: string | Date): {
  weekday: string
  monthDay: string
  time: string
} | null {
  const date = parseStudioInstant(value)
  if (!date) return null
  return {
    weekday: new Intl.DateTimeFormat('en-US', { timeZone: STUDIO_TZ, weekday: 'short' }).format(date),
    monthDay: new Intl.DateTimeFormat('en-US', {
      timeZone: STUDIO_TZ,
      month: 'short',
      day: 'numeric',
    }).format(date),
    time: new Intl.DateTimeFormat('en-US', {
      timeZone: STUDIO_TZ,
      hour: 'numeric',
      minute: '2-digit',
    }).format(date),
  }
}
