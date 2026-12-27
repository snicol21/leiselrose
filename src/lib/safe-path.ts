const CONTROL_CHARS = /[\u0000-\u001F\u007F]/

function decodePath(value: string): string | null {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

function isSafeRelativePath(value: string): boolean {
  if (!value.startsWith('/')) return false
  if (value.startsWith('//') || value.startsWith('/\\')) return false
  if (value.includes('\\') || value.includes('://')) return false
  if (CONTROL_CHARS.test(value)) return false
  return true
}

export function safeInternalPath(value: string | null | undefined, fallback: string): string {
  const trimmed = String(value || '').trim()
  if (!trimmed) return fallback
  if (!isSafeRelativePath(trimmed)) return fallback

  const decoded = decodePath(trimmed)
  if (!decoded || (decoded !== trimmed && !isSafeRelativePath(decoded))) return fallback
  if (decoded.startsWith('//') || decoded.startsWith('/\\') || decoded.includes('\\') || decoded.includes('://')) {
    return fallback
  }
  if (CONTROL_CHARS.test(decoded)) return fallback
  return trimmed
}

export function defaultPostLoginPath(role?: string | null): string {
  if (role === 'admin' || role === 'co_admin') return '/studio'
  return '/my-nails'
}
