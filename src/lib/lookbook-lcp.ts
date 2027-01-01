import { isVideoMedia, mediaDisplayUrl, videoPosterUrl } from './media'
import type { PublicLookbookSet } from './privacy'

export type LookbookLcpImage = {
  mobileUrl: string
  desktopUrl: string
}

export function lookbookLcpImage(sets: PublicLookbookSet[]): LookbookLcpImage | null {
  const photo = sets[0]?.photos[0]
  if (!photo) return null
  if (isVideoMedia(photo)) {
    const mobileUrl = photo.thumbUrl || videoPosterUrl(photo) || photo.cardUrl || null
    const desktopUrl = photo.cardUrl || mobileUrl
    if (!mobileUrl || !desktopUrl) return null
    return { mobileUrl, desktopUrl }
  }
  const mobileUrl = mediaDisplayUrl(photo, 'thumb') || mediaDisplayUrl(photo, 'card') || photo.url || null
  const desktopUrl = mediaDisplayUrl(photo, 'card') || mobileUrl
  if (!mobileUrl || !desktopUrl) return null
  return { mobileUrl, desktopUrl }
}

export function lookbookLcpImageUrl(sets: PublicLookbookSet[]): string | null {
  return lookbookLcpImage(sets)?.desktopUrl || null
}

export function lookbookQueryFromSearchParams(
  params: Record<string, string | string[] | undefined>,
): string {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value) query.set(key, value)
    else if (Array.isArray(value) && value[0]) query.set(key, value[0])
  }
  return query.toString()
}
