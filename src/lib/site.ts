export const DEFAULT_SITE_URL = 'https://leiselrose.com'
export const SITE_NAME = 'Leisel Rose'
export const SITE_TAGLINE = 'Hand-painted nails, made just for you.'
export const SITE_DESCRIPTION =
  'Leisel Rose is an invite-only nail art studio. Browse the public lookbook of finished sets, shapes, and glossy color stories.'

export function siteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || DEFAULT_SITE_URL).trim()
  return raw.replace(/\/$/, '') || DEFAULT_SITE_URL
}

export function metadataBaseUrl(): URL {
  try {
    return new URL(siteUrl())
  } catch {
    return new URL(DEFAULT_SITE_URL)
  }
}

export function absoluteUrl(path = '/'): string {
  const base = siteUrl()
  if (!path) return base
  if (/^https?:\/\//i.test(path)) return path
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}

export function firstName(displayName: string | null | undefined): string {
  const trimmed = String(displayName || '').trim()
  if (!trimmed) return 'friend'
  return trimmed.split(/\s+/)[0] || 'friend'
}

export { getFirstName, getFullName, greetingFirstName } from './names'
