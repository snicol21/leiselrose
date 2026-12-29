import type { Payload, PayloadRequest } from 'payload'
import { ensureMediaPlaceholder, mediaNeedsPlaceholderWork } from './ensure-media-placeholder'
import { ensureMediaRendition, mediaNeedsRenditionWork } from './ensure-media-rendition'
import { isVideoMedia, type MediaLike } from './media'
import { MEDIA_PLACEHOLDER_CONTEXT_KEY } from './media-placeholder'
import { MEDIA_RENDITION_CONTEXT_KEY } from './video-rendition'
import type { Media } from '@/payload-types'

export const MEDIA_FILE_REPLACED_CONTEXT_KEY = 'mediaFileReplaced'

export type MediaFileLike = {
  filename?: string | null
  filesize?: number | null
  mimeType?: string | null
  url?: string | null
}

export function mediaFileWasReplaced(
  previous: MediaFileLike | null | undefined,
  next: MediaFileLike | null | undefined,
  options?: { hasUpload?: boolean },
): boolean {
  if (options?.hasUpload) return true
  if (!previous || !next) return false
  return (
    String(previous.filename || '') !== String(next.filename || '') ||
    Number(previous.filesize || 0) !== Number(next.filesize || 0) ||
    String(previous.mimeType || '') !== String(next.mimeType || '')
  )
}

export function clearedMediaDerivativeFields(media?: MediaLike | null) {
  const cleared: Record<string, unknown> = {
    blurDataURL: null,
    dominantColor: null,
    renditionUrl: null,
    renditionFilename: null,
    renditionFilesize: null,
    renditionWidth: null,
    renditionHeight: null,
    renditionSkipped: false,
  }
  if (isVideoMedia(media)) {
    cleared.sizes = { card: null, thumb: null }
  }
  return cleared
}

export function shouldSkipMediaDerivativeHooks(context?: Record<string, unknown> | null): boolean {
  return Boolean(context?.[MEDIA_PLACEHOLDER_CONTEXT_KEY] || context?.[MEDIA_RENDITION_CONTEXT_KEY])
}

export async function ensureMediaDerivatives(
  payload: Payload,
  input: Media,
  options?: { force?: boolean; req?: PayloadRequest },
): Promise<Media> {
  let media = input
  const force = Boolean(options?.force)
  const req = options?.req

  try {
    const placeholder = await ensureMediaPlaceholder(payload, media, { force, req })
    media = placeholder.media
  } catch (error) {
    payload.logger.warn({
      err: error,
      msg: `Could not build a media placeholder for ${media.id}`,
    })
  }

  try {
    const rendition = await ensureMediaRendition(payload, media, { force, req })
    media = rendition.media
  } catch (error) {
    payload.logger.warn({
      err: error,
      msg: `Could not build a media rendition for ${media.id}`,
    })
  }

  return media
}

export function mediaNeedsDerivativeWork(media: Media): boolean {
  return mediaNeedsPlaceholderWork(media) || mediaNeedsRenditionWork(media)
}
