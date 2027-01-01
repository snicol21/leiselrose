import type { Payload, PayloadRequest } from 'payload'
import { findMediaByFilename } from './ensure-media-placeholder'
import { isVideoMedia, type MediaLike } from './media'
import { mediaFileExists } from './media-file-exists'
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

const RENDITION_STORE_ATTEMPTS = 3

function skipContext() {
  return {
    [MEDIA_PLACEHOLDER_CONTEXT_KEY]: true,
    [MEDIA_RENDITION_CONTEXT_KEY]: true,
  }
}

function recordedRenditionFilename(media: Media): string | null {
  if (media.renditionFilename) return media.renditionFilename
  const url = media.renditionUrl
  if (!url) return null
  return url.split('?')[0]?.split('#')[0]?.split('/').pop() || null
}

export function mediaNeedsRenditionWork(media: Media): boolean {
  if (!isVideoMedia(media as MediaLike)) return false
  if (isRenditionFilename(media.filename) || isRenditionFilename(media.url)) return false
  if (media.renditionSkipped) return false
  if (media.renditionUrl || media.renditionFilename) return false
  return true
}

export async function mediaRenditionFileMissing(media: Media): Promise<boolean> {
  if (!isVideoMedia(media as MediaLike)) return false
  if (isRenditionFilename(media.filename) || isRenditionFilename(media.url)) return false
  if (media.renditionSkipped) return false
  const filename = recordedRenditionFilename(media)
  if (!filename) return false
  return !(await mediaFileExists(filename))
}

export async function mediaNeedsRenditionRepair(media: Media): Promise<boolean> {
  return mediaNeedsRenditionWork(media) || (await mediaRenditionFileMissing(media))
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

async function updateRenditionFields(
  payload: Payload,
  video: Media,
  data: Record<string, unknown>,
  req?: PayloadRequest,
): Promise<Media> {
  return (await payload.update({
    collection: 'media',
    id: video.id,
    overrideAccess: true,
    req,
    context: skipContext(),
    data,
  })) as Media
}

async function clearMissingRendition(payload: Payload, video: Media, req?: PayloadRequest): Promise<Media> {
  return updateRenditionFields(
    payload,
    video,
    {
      renditionUrl: null,
      renditionFilename: null,
      renditionFilesize: null,
      renditionWidth: null,
      renditionHeight: null,
      renditionSkipped: false,
    },
    req,
  )
}

async function markRenditionSkipped(payload: Payload, video: Media, req?: PayloadRequest): Promise<Media> {
  return updateRenditionFields(payload, video, { renditionSkipped: true }, req)
}

async function storeRenditionFile(
  payload: Payload,
  input: Media,
  filename: string,
  file: { data: Buffer; mimetype: string; name: string; size: number },
  existing: Media | null,
  req?: PayloadRequest,
): Promise<Media | null> {
  for (let attempt = 1; attempt <= RENDITION_STORE_ATTEMPTS; attempt += 1) {
    try {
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
      const storedName = stored.filename || filename
      if (await mediaFileExists(storedName)) return stored
      payload.logger.warn(`Rendition file ${storedName} was not in storage after attempt ${attempt}`)
    } catch (error) {
      payload.logger.warn({
        err: error,
        msg: `Could not store rendition ${filename} on attempt ${attempt}`,
      })
    }
  }
  return null
}

export async function ensureMediaRendition(
  payload: Payload,
  input: Media,
  options?: { force?: boolean; req?: PayloadRequest },
): Promise<EnsureMediaRenditionResult> {
  const req = options?.req
  const force = Boolean(options?.force)
  const missingFile = await mediaRenditionFileMissing(input)
  if (!force && !missingFile && !mediaNeedsRenditionWork(input)) {
    return { media: input, skipped: true, generated: false, keptOriginal: Boolean(input.renditionSkipped) }
  }
  if (
    (force || missingFile) &&
    (!isVideoMedia(input as MediaLike) || isRenditionFilename(input.filename) || isRenditionFilename(input.url))
  ) {
    return { media: input, skipped: true, generated: false, keptOriginal: false }
  }

  const filename = renditionFilenameForVideo(input.filename, input.id)
  const existing = await findMediaByFilename(payload, filename, req)
  if (existing && !force && !missingFile && (await mediaFileExists(existing.filename || filename))) {
    const attached = await attachRendition(payload, input, existing, req)
    return { media: attached, skipped: false, generated: false, keptOriginal: false }
  }

  const bytes = await readMediaBytes(input)
  if (!bytes) {
    const media = missingFile ? await clearMissingRendition(payload, input, req) : input
    return { media, skipped: false, generated: false, keptOriginal: false }
  }

  const rendition = await transcodeVideoRendition(bytes, input.filename || 'clip.mp4')
  if (!rendition) {
    const media = missingFile ? await clearMissingRendition(payload, input, req) : input
    return { media, skipped: false, generated: false, keptOriginal: false }
  }

  const originalBytes = input.filesize || bytes.byteLength
  if (!renditionIsWorthKeeping(originalBytes, rendition.filesize)) {
    const skipped = await markRenditionSkipped(payload, input, req)
    return { media: skipped, skipped: false, generated: false, keptOriginal: true }
  }

  const stored = await storeRenditionFile(
    payload,
    input,
    filename,
    {
      data: rendition.buffer,
      mimetype: 'video/mp4',
      name: filename,
      size: rendition.filesize,
    },
    existing,
    req,
  )
  if (!stored) {
    const media = await clearMissingRendition(payload, input, req)
    return { media, skipped: false, generated: false, keptOriginal: false }
  }

  const attached = await attachRendition(payload, input, stored, req)
  return { media: attached, skipped: false, generated: true, keptOriginal: false }
}
