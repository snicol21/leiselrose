const PLACEHOLDER_EMAIL_DOMAIN = 'clients.leiselrose.invalid'

function e164FromDigits(digits: string): string | null {
  if (!/^[1-9]\d{7,14}$/.test(digits)) return null
  return `+${digits}`
}

export function normalizePhoneToE164(value?: string | null): string | null {
  if (!value) return null

  const raw = value.trim()
  if (!raw) return null

  if (raw.startsWith('+')) {
    return e164FromDigits(raw.slice(1).replace(/\D/g, ''))
  }

  const digits = raw.replace(/\D/g, '')
  if (!digits) return null

  if (digits.length === 10) {
    return `+1${digits}`
  }

  if (digits.length === 11 && digits.startsWith('1')) {
    return `+${digits}`
  }

  return null
}

function phoneDigits(value?: string | null): string | null {
  const normalized = normalizePhoneToE164(value)
  if (!normalized) return null
  return normalized.replace(/\D/g, '')
}

export function placeholderEmailForPhone(phone: string): string {
  const digits = phoneDigits(phone)
  if (!digits) {
    throw new Error('Cannot build a placeholder email without a valid phone number.')
  }
  return `phone-${digits}@${PLACEHOLDER_EMAIL_DOMAIN}`
}

export function isPlaceholderEmail(email?: string | null): boolean {
  return Boolean(email?.toLowerCase().endsWith(`@${PLACEHOLDER_EMAIL_DOMAIN}`))
}

export function visibleEmail(email?: string | null): string | null {
  if (!email || isPlaceholderEmail(email)) return null
  return email
}

export const WELCOME_INVITE_CONTACT_HINT = 'Add a phone or email first'

export function hasWelcomeInviteContact(contact: {
  phone?: string | null
  email?: string | null
}): boolean {
  return Boolean(normalizePhoneToE164(contact.phone) || visibleEmail(contact.email)?.trim())
}

export function formatPhoneDisplay(value?: string | null): string {
  const normalized = normalizePhoneToE164(value)
  if (!normalized) return value?.trim() || ''
  if (normalized.startsWith('+1') && normalized.length === 12) {
    return `(${normalized.slice(2, 5)}) ${normalized.slice(5, 8)}-${normalized.slice(8)}`
  }
  return normalized
}

const US_LOCAL_DIGIT_LIMIT = 10
const E164_DIGIT_LIMIT = 15
const PHONE_FORMATTING_CHARS = new Set(['(', ')', ' ', '-', '+'])

export type PhoneInputChange = {
  previousValue: string
  nextValue: string
  selectionStart: number
}

export type PhoneInputChangeResult = {
  value: string
  selectionStart: number
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

function isDigitChar(value: string): boolean {
  return value >= '0' && value <= '9'
}

function explicitNonUsInternational(value: string): boolean {
  const trimmed = value.trimStart()
  if (!trimmed.startsWith('+')) return false
  const digits = digitsOnly(trimmed.slice(1))
  if (!digits) return true
  return digits[0] !== '1'
}

function formatUsLocalDigits(digits: string): string {
  if (!digits) return ''
  if (digits.length <= 3) return digits
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6, US_LOCAL_DIGIT_LIMIT)}`
}

function extractUsLocalDigits(value: string): { digits: string; pendingPlusOne: boolean } {
  const trimmed = value.trim()
  let digits = digitsOnly(value)
  const explicitPlusOne = trimmed.startsWith('+1')

  if (explicitPlusOne) {
    if (digits.startsWith('1')) digits = digits.slice(1)
    return {
      digits: digits.slice(0, US_LOCAL_DIGIT_LIMIT),
      pendingPlusOne: digits.length === 0,
    }
  }

  if (digits.startsWith('1') && digits.length > 1) {
    digits = digits.slice(1)
  }

  return {
    digits: digits.slice(0, US_LOCAL_DIGIT_LIMIT),
    pendingPlusOne: false,
  }
}

function findSingleDeletionIndex(previous: string, next: string): number | null {
  if (next.length !== previous.length - 1) return null
  let index = 0
  while (index < next.length && previous[index] === next[index]) index += 1
  if (previous.slice(index + 1) === next.slice(index)) return index
  return null
}

function removeDigitForFormattingDeletion(previous: string, deleteIndex: number): string {
  let digitIndex = -1
  for (let index = deleteIndex - 1; index >= 0; index -= 1) {
    if (isDigitChar(previous[index] || '')) {
      digitIndex = index
      break
    }
  }
  if (digitIndex < 0) {
    for (let index = deleteIndex + 1; index < previous.length; index += 1) {
      if (isDigitChar(previous[index] || '')) {
        digitIndex = index
        break
      }
    }
  }
  if (digitIndex < 0) {
    return previous.slice(0, deleteIndex) + previous.slice(deleteIndex + 1)
  }
  return previous.slice(0, digitIndex) + previous.slice(digitIndex + 1)
}

function sourceAfterFormattingDeletion(previousValue: string, nextValue: string): string {
  if (!previousValue) return nextValue
  const deleteIndex = findSingleDeletionIndex(previousValue, nextValue)
  if (deleteIndex == null) return nextValue
  const deleted = previousValue[deleteIndex] || ''
  if (!PHONE_FORMATTING_CHARS.has(deleted)) return nextValue
  if (digitsOnly(previousValue) !== digitsOnly(nextValue)) return nextValue
  return removeDigitForFormattingDeletion(previousValue, deleteIndex)
}

function strippedLeadingUsCountryCode(source: string, formatted: string): boolean {
  if (formatted.startsWith('+')) return false
  const sourceDigits = digitsOnly(source)
  const formattedDigits = digitsOnly(formatted)
  return (
    sourceDigits.startsWith('1') &&
    sourceDigits.length > 1 &&
    formattedDigits === sourceDigits.slice(1, 1 + US_LOCAL_DIGIT_LIMIT)
  )
}

function removedDigitIndex(previous: string, deleteIndex: number): number {
  for (let index = deleteIndex - 1; index >= 0; index -= 1) {
    if (isDigitChar(previous[index] || '')) return index
  }
  for (let index = deleteIndex + 1; index < previous.length; index += 1) {
    if (isDigitChar(previous[index] || '')) return index
  }
  return -1
}

function caretFromDigitCount(formatted: string, digitsBefore: number, atEnd: boolean): number {
  if (atEnd) return formatted.length
  if (digitsBefore <= 0) return 0
  let seen = 0
  for (let index = 0; index < formatted.length; index += 1) {
    if (isDigitChar(formatted[index] || '')) {
      seen += 1
      if (seen === digitsBefore) return index + 1
    }
  }
  return formatted.length
}

export function formatPhoneInput(value: string, previousValue = ''): string {
  const source = sourceAfterFormattingDeletion(previousValue, value)

  if (explicitNonUsInternational(source)) {
    const digits = digitsOnly(source).slice(0, E164_DIGIT_LIMIT)
    return digits ? `+${digits}` : '+'
  }

  const { digits, pendingPlusOne } = extractUsLocalDigits(source)
  if (pendingPlusOne) return '+1'
  return formatUsLocalDigits(digits)
}

export function formatPhoneInputChange(change: PhoneInputChange): PhoneInputChangeResult {
  const previousValue = change.previousValue
  const nextValue = change.nextValue
  const selectionStart = Math.max(0, Math.min(change.selectionStart, nextValue.length))
  const source = sourceAfterFormattingDeletion(previousValue, nextValue)
  const value = formatPhoneInput(nextValue, previousValue)

  let digitsBefore = digitsOnly(nextValue.slice(0, selectionStart)).length
  if (source !== nextValue) {
    const deleteIndex = findSingleDeletionIndex(previousValue, nextValue)
    if (deleteIndex != null) {
      const digitIndex = removedDigitIndex(previousValue, deleteIndex)
      if (digitIndex >= 0 && digitIndex < deleteIndex && selectionStart >= deleteIndex) {
        digitsBefore = Math.max(0, digitsBefore - 1)
      }
    }
  }

  if (strippedLeadingUsCountryCode(source, value) && digitsBefore > 0) {
    digitsBefore -= 1
  }

  return {
    value,
    selectionStart: caretFromDigitCount(value, digitsBefore, selectionStart === nextValue.length),
  }
}

export function looksLikeEmail(value: string): boolean {
  return value.includes('@')
}
