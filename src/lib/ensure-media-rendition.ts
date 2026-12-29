import type { Payload, PayloadRequest } from 'payload'
import { findMediaByFilename } from './ensure-media-placeholder'
import { isVideoMedia, type MediaLike } from './media'
import { MEDIA_PLACEHOLDER_CONTEXT_KEY } from './media-placeholder'
import { readMediaBytes } from './read-media-bytes'
import {
  isRenditionFilename,
  MEDIA_RENDITION_CONTEXT_KEY,
  renditionFilenameForVideo,
  renditionIsWorthKeeping,
} from './video-rendition'
import { transcodeVideoRendition } from './video-rendition-server'
import type { Media } from '@/payload-types'

export type EnsureMediaRenditionResult = {
  media: Media
  skipped: boolean
  generated: boolean
  keptOriginal: boolean
}

function skipContext() {
  return {
    [MEDIA_PLACEHOLDER_CONTEXT_KEY]: true,
    [MEDIA_RENDITION_CONTEXT_KEY]: true,
  }
}

export function mediaNeedsRenditionWork(media: Media): boolean {
  if (!isVideoMedia(media as MediaLike)) return false
  if (isRenditionFilename(media.filename) || isRenditionFilename(media.url)) return false
  if (media.renditionUrl || media.renditionFilename) return false
  if (media.renditionSkipped) return false
  return true
}

async function attachRendition(
  payload: Payload,
  video: Media,
  rendition: Media,
  req?: PayloadRequest,
): Promise<Media> {
  return (await payload.update({
    collection: 'media',
    id: video.id,
    overrideAccess: true,
    req,
    context: skipContext(),
    data: {
      renditionUrl: rendition.url || (rendition.filename ? `/api/media/file/${rendition.filename}` : null),
      renditionFilename: rendition.filename || null,
      renditionFilesize: rendition.filesize || null,
      renditionWidth: rendition.width || null,
      renditionHeight: rendition.height || null,
      renditionSkipped: false,
    },
  })) as Media
}

async function markRenditionSkipped(payload: Payload, video: Media, req?: PayloadRequest): Promise<Media> {
  return (await payload.update({
    collection: 'media',
    id: video.id,
    overrideAccess: true,
    req,
    context: skipContext(),
    data: {
      renditionSkipped: true,
    },
  })) as Media
}

export async function ensureMediaRendition(
  payload: Payload,
  input: Media,
  options?: { force?: boolean; req?: PayloadRequest },
): Promise<EnsureMediaRenditionResult> {
  const req = options?.req
  const force = Boolean(options?.force)
  if (!force && !mediaNeedsRenditionWork(input)) {
    return { media: input, skipped: true, generated: false, keptOriginal: Boolean(input.renditionSkipped) }
  }
  if (force && (!isVideoMedia(input as MediaLike) || isRenditionFilename(input.filename) || isRenditionFilename(input.url))) {
    return { media: input, skipped: true, generated: false, keptOriginal: false }
  }

  const filename = renditionFilenameForVideo(input.filename, input.id)
  const existing = await findMediaByFilename(payload, filename, req)
  if (existing && !force) {
    const attached = await attachRendition(payload, input, existing, req)
    return { media: attached, skipped: false, generated: false, keptOriginal: false }
  }

  const bytes = await readMediaBytes(input)
  if (!bytes) {
    return { media: input, skipped: false, generated: false, keptOriginal: false }
  }

  const rendition = await transcodeVideoRendition(bytes, input.filename || 'clip.mp4')
  if (!rendition) {
    return { media: input, skipped: false, generated: false, keptOriginal: false }
  }

  const originalBytes = input.filesize || bytes.byteLength
  if (!renditionIsWorthKeeping(originalBytes, rendition.filesize)) {
    const skipped = await markRenditionSkipped(payload, input, req)
    return { media: skipped, skipped: false, generated: false, keptOriginal: true }
  }

  const file = {
    data: rendition.buffer,
    mimetype: 'video/mp4',
    name: filename,
    size: rendition.filesize,
  }
  const stored = existing
    ? ((await payload.update({
        collection: 'media',
        id: existing.id,
        overrideAccess: true,
        req,
        context: skipContext(),
        data: { alt: existing.alt || input.alt || 'Finished nail set by Leisel Rose' },
        file,
      })) as Media)
    : ((await payload.create({
        collection: 'media',
        overrideAccess: true,
        req,
        context: skipContext(),
        data: { alt: input.alt || 'Finished nail set by Leisel Rose' },
        file,
      })) as Media)

  const attached = await attachRendition(payload, input, stored, req)
  return { media: attached, skipped: false, generated: true, keptOriginal: false }
}
