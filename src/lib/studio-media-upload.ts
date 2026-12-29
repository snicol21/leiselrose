import { del } from '@vercel/blob'
import type { Payload, PayloadRequest } from 'payload'
import { isVideoMedia, mimeTypeFromUpload, validateStudioMediaFile, videoPosterUrl, type MediaLike } from './media'
import { MEDIA_PLACEHOLDER_CONTEXT_KEY } from './media-placeholder'
import { MEDIA_RENDITION_CONTEXT_KEY } from './video-rendition'
import {
  isTrustedStudioBlobUrl,
  studioBlobReadWriteToken,
  type StudioDirectMediaRef,
} from './studio-blob'
import type { Media } from '@/payload-types'

function asUploadFile(file: File) {
  return file.arrayBuffer().then((buffer) => ({
    data: Buffer.from(buffer),
    mimetype: mimeTypeFromUpload(file),
    name: file.name || 'set.jpg',
    size: file.size,
  }))
}

function posterSizeFromMedia(poster: Media, size: 'card' | 'thumb') {
  const generated = poster.sizes?.[size]
  if (generated?.filename) {
    return {
      filename: generated.filename,
      mimeType: generated.mimeType || 'image/jpeg',
      width: generated.width || poster.width || null,
      height: generated.height || poster.height || null,
      filesize: generated.filesize || poster.filesize || null,
    }
  }
  if (!poster.filename) return null
  return {
    filename: poster.filename,
    mimeType: poster.mimeType || 'image/jpeg',
    width: poster.width || null,
    height: poster.height || null,
    filesize: poster.filesize || null,
  }
}

function videoPosterSizesFromImage(poster: Media) {
  const card = posterSizeFromMedia(poster, 'card')
  const thumb = posterSizeFromMedia(poster, 'thumb')
  if (!card && !thumb) return null
  return {
    ...(card ? { card } : {}),
    ...(thumb ? { thumb } : {}),
  }
}

export async function attachPosterToVideoMedia(
  payload: Payload,
  video: Media,
  poster: Media,
  req?: PayloadRequest,
): Promise<Media> {
  const sizes = videoPosterSizesFromImage(poster)
  if (!sizes) return video
  return (await payload.update({
    collection: 'media',
    id: video.id,
    overrideAccess: true,
    req,
    context: {
      [MEDIA_PLACEHOLDER_CONTEXT_KEY]: true,
      [MEDIA_RENDITION_CONTEXT_KEY]: true,
    },
    data: { sizes },
  })) as Media
}

async function fileFromStudioBlob(ref: StudioDirectMediaRef): Promise<File> {
  if (!isTrustedStudioBlobUrl(ref.url)) {
    throw new Error('That upload could not be verified.')
  }
  const response = await fetch(ref.url)
  if (!response.ok) {
    throw new Error('Could not read the uploaded photo or clip.')
  }
  const buffer = Buffer.from(await response.arrayBuffer())
  if (buffer.byteLength <= 0) {
    throw new Error('The uploaded photo or clip was empty.')
  }
  const mimeType = mimeTypeFromUpload({ name: ref.filename, type: ref.mimeType, size: buffer.byteLength })
  const file = new File([buffer], ref.filename || 'set.jpg', { type: mimeType || ref.mimeType })
  const mediaError = validateStudioMediaFile(file)
  if (mediaError) throw new Error(mediaError)
  return file
}

async function deleteStudioBlob(url: string) {
  const token = studioBlobReadWriteToken()
  if (!token || !isTrustedStudioBlobUrl(url, token)) return
  try {
    await del(url, { token })
  } catch {
    // Temporary client uploads are cleaned up on a best-effort basis.
  }
}

export async function createStudioMediaFromDirectUpload(
  payload: Payload,
  media: StudioDirectMediaRef,
  alt: string,
): Promise<Media> {
  const file = await fileFromStudioBlob(media)
  const poster = media.poster ? await fileFromStudioBlob(media.poster) : null
  try {
    return await createStudioMediaFromUpload(payload, file, poster, alt)
  } finally {
    await deleteStudioBlob(media.url)
    if (media.poster?.url) await deleteStudioBlob(media.poster.url)
  }
}

export async function createStudioMediaFromUpload(
  payload: Payload,
  file: File,
  poster: File | null,
  alt: string,
): Promise<Media> {
  const media = (await payload.create({
    collection: 'media',
    overrideAccess: true,
    data: { alt },
    file: await asUploadFile(file),
  })) as Media

  if (!isVideoMedia(media) || videoPosterUrl(media as MediaLike) || !poster || poster.size <= 0) {
    return media
  }

  const posterMedia = (await payload.create({
    collection: 'media',
    overrideAccess: true,
    data: { alt },
    file: await asUploadFile(poster),
  })) as Media

  return attachPosterToVideoMedia(payload, media, posterMedia)
}

export function posterFilesFromForm(form: FormData, photoCount: number): Array<File | null> {
  const posters = form.getAll('posters')
  return Array.from({ length: photoCount }, (_, index) => {
    const item = posters[index]
    return item instanceof File && item.size > 0 ? item : null
  })
}
