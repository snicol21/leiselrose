export const PUBLIC_SITE_HOST = 'leiselrose.com'
export const PUBLIC_SITE_ORIGIN = `https://${PUBLIC_SITE_HOST}`

export function sharePathForSet(opts: {
  id: string | number
  featuredInLookbook?: boolean | null
  receiptShareToken?: string | null
}): string {
  const id = String(opts.id)
  if (opts.featuredInLookbook) return `/sets/${id}`
  if (opts.receiptShareToken) return `/sets/${id}?share=${opts.receiptShareToken}`
  return `/sets/${id}`
}

export function publicShareUrl(path: string, origin?: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  const hostOrigin = origin?.replace(/\/$/, '')
  if (hostOrigin && /localhost|127\.0\.0\.1/.test(hostOrigin)) {
    return `${hostOrigin}${normalized}`
  }
  return `${PUBLIC_SITE_ORIGIN}${normalized}`
}

export function shareFileName(title: string, kind: 'story' | 'post'): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
  return `leisel-rose-${slug || 'set'}-${kind}.png`
}
