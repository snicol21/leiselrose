import type { Payload } from 'payload'
import { isVideoMedia, mimeTypeFromUpload, videoPosterUrl, type MediaLike } from './media'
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

export async function attachPosterToVideoMedia(payload: Payload, video: Media, poster: Media): Promise<Media> {
  const sizes = videoPosterSizesFromImage(poster)
  if (!sizes) return video
  return (await payload.update({
    collection: 'media',
    id: video.id,
    overrideAccess: true,
    data: { sizes },
  })) as Media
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
