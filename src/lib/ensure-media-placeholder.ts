import type { Payload, PayloadRequest } from 'payload'
import {
  generateMediaPlaceholder,
  isBlurDataURL,
  isDominantColor,
  MEDIA_PLACEHOLDER_CONTEXT_KEY,
} from './media-placeholder'
import { isVideoMedia, videoPosterUrl, type MediaLike } from './media'
import { readMediaBytes } from './read-media-bytes'
import { isRenditionFilename } from './video-rendition'
import { attachPosterToVideoMedia } from './studio-media-upload'
import { extractVideoPosterJpeg, posterFilenameForVideo } from './video-poster-server'
import type { Media } from '@/payload-types'

export type EnsureMediaPlaceholderResult = {
  media: Media
  skipped: boolean
  posterGenerated: boolean
  placeholderGenerated: boolean
}

function mediaHasPlaceholder(media: MediaLike & { blurDataURL?: string | null; dominantColor?: string | null }): boolean {
  return isBlurDataURL(media.blurDataURL) && isDominantColor(media.dominantColor)
}

function posterSource(media: Media): { url?: string | null; filename?: string | null } | null {
  const thumb = media.sizes?.thumb
  const card = media.sizes?.card
  if (thumb?.filename || thumb?.url) return { filename: thumb.filename, url: thumb.url }
  if (card?.filename || card?.url) return { filename: card.filename, url: card.url }
  return null
}

export async function findMediaByFilename(
  payload: Payload,
  filename: string,
  req?: PayloadRequest,
): Promise<Media | null> {
  const result = await payload.find({
    collection: 'media',
    overrideAccess: true,
    limit: 1,
    depth: 0,
    req,
    where: { filename: { equals: filename } },
  })
  return (result.docs[0] as Media | undefined) || null
}

async function createPosterMedia(
  payload: Payload,
  video: Media,
  jpeg: Buffer,
  req?: PayloadRequest,
): Promise<Media> {
  return (await payload.create({
    collection: 'media',
    overrideAccess: true,
    req,
    context: { [MEDIA_PLACEHOLDER_CONTEXT_KEY]: true },
    data: { alt: video.alt || 'Finished nail set by Leisel Rose' },
    file: {
      data: jpeg,
      mimetype: 'image/jpeg',
      name: posterFilenameForVideo(video.filename, video.id),
      size: jpeg.length,
    },
  })) as Media
}

async function ensureVideoPoster(
  payload: Payload,
  video: Media,
  req?: PayloadRequest,
): Promise<{ media: Media; generated: boolean }> {
  if (videoPosterUrl(video as MediaLike)) return { media: video, generated: false }

  const existing = await findMediaByFilename(payload, posterFilenameForVideo(video.filename, video.id), req)
  if (existing) {
    const attached = await attachPosterToVideoMedia(payload, video, existing, req)
    return { media: attached, generated: false }
  }

  const bytes = await readMediaBytes(video)
  if (!bytes) return { media: video, generated: false }
  const jpeg = await extractVideoPosterJpeg(bytes, video.filename || 'clip.mp4')
  if (!jpeg) return { media: video, generated: false }

  const poster = await createPosterMedia(payload, video, jpeg, req)
  await ensureMediaPlaceholder(payload, poster, { req })
  const attached = await attachPosterToVideoMedia(payload, video, poster, req)
  return { media: attached, generated: true }
}

async function placeholderSourceBytes(media: Media): Promise<Buffer | null> {
  if (isVideoMedia(media as MediaLike)) {
    const poster = posterSource(media)
    if (!poster) return null
    return readMediaBytes(poster)
  }
  return readMediaBytes(media)
}

export async function ensureMediaPlaceholder(
  payload: Payload,
  input: Media,
  options?: { force?: boolean; req?: PayloadRequest },
): Promise<EnsureMediaPlaceholderResult> {
  let media = input
  let posterGenerated = false
  const req = options?.req

  if (isVideoMedia(media as MediaLike) && !videoPosterUrl(media as MediaLike)) {
    const posterResult = await ensureVideoPoster(payload, media, req)
    media = posterResult.media
    posterGenerated = posterResult.generated
  }

  if (!options?.force && mediaHasPlaceholder(media)) {
    return {
      media,
      skipped: !posterGenerated,
      posterGenerated,
      placeholderGenerated: false,
    }
  }

  const bytes = await placeholderSourceBytes(media)
  if (!bytes) {
    return {
      media,
      skipped: !posterGenerated,
      posterGenerated,
      placeholderGenerated: false,
    }
  }

  const placeholder = await generateMediaPlaceholder(bytes)
  const updated = (await payload.update({
    collection: 'media',
    id: media.id,
    overrideAccess: true,
    req,
    context: { [MEDIA_PLACEHOLDER_CONTEXT_KEY]: true },
    data: {
      blurDataURL: placeholder.blurDataURL,
      dominantColor: placeholder.dominantColor,
    },
  })) as Media

  return {
    media: updated,
    skipped: false,
    posterGenerated,
    placeholderGenerated: true,
  }
}

export function mediaNeedsPlaceholderWork(media: Media): boolean {
  // Rendition files are derivatives of the original clip and are never shown on
  // their own, so they do not need their own poster or placeholder.
  if (isRenditionFilename(media.filename) || isRenditionFilename(media.url)) return false
  if (isVideoMedia(media as MediaLike) && !videoPosterUrl(media as MediaLike)) return true
  return !mediaHasPlaceholder(media)
}
