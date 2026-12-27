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

export function looksLikeEmail(value: string): boolean {
  return value.includes('@')
}
