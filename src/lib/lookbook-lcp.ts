import { isVideoMedia, mediaDisplayUrl, videoPosterUrl } from './media'
import type { PublicLookbookSet } from './privacy'

export function lookbookLcpImageUrl(sets: PublicLookbookSet[]): string | null {
  const photo = sets[0]?.photos[0]
  if (!photo) return null
  if (isVideoMedia(photo)) {
    return photo.cardUrl || photo.thumbUrl || videoPosterUrl(photo)
  }
  return mediaDisplayUrl(photo, 'card') || photo.url || null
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
