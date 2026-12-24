export function normalizePhoneToE164(value?: string | null): string | null {
  if (!value) return null

  const raw = value.trim()
  if (!raw) return null

  if (/^\+[1-9]\d{7,14}$/.test(raw)) {
    return raw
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
