export const MEDIA_FILE_ACCEPT =
  'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm'
export const VIDEO_MAX_BYTES = 25 * 1024 * 1024
export const IMAGE_MAX_BYTES = 40 * 1024 * 1024
export const VIDEO_SIZE_ERROR = 'Short videos must be 25 MB or smaller.'
export const IMAGE_SIZE_ERROR = 'Photos must be 40 MB or smaller.'
const MEDIA_TYPE_ERROR = 'Choose a photo or a short MP4, MOV, or WebM clip.'

const VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm'])
const SAFE_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
])
const BLOCKED_UPLOAD_EXTENSIONS = new Set(['svg', 'html', 'htm', 'js', 'mjs', 'xml', 'xhtml'])
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm'])
const GENERIC_UPLOAD_MIME_TYPES = new Set(['', 'application/octet-stream', 'binary/octet-stream'])
const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
  'image/heic-sequence': 'image/heic',
  'image/heif-sequence': 'image/heif',
  'video/mov': 'video/quicktime',
}
const IMAGE_EXTENSION_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
}
const VIDEO_EXTENSION_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
}

export type MediaSizeName = 'full' | 'card' | 'thumb'

export type MediaSizeLike = {
  url?: string | null
  width?: number | null
  height?: number | null
  filename?: string | null
  mimeType?: string | null
}

export type MediaLike = {
  mimeType?: string | null
  filename?: string | null
  url?: string | null
  name?: string | null
  alt?: string | null
  width?: number | null
  height?: number | null
  cardUrl?: string | null
  thumbUrl?: string | null
  sizes?: {
    card?: MediaSizeLike | null
    thumb?: MediaSizeLike | null
  } | null
  focalX?: number | null
  focalY?: number | null
  focalZoom?: number | null
  blurDataURL?: string | null
  dominantColor?: string | null
  filesize?: number | null
  renditionUrl?: string | null
  renditionFilename?: string | null
  renditionFilesize?: number | null
  renditionWidth?: number | null
  renditionHeight?: number | null
  renditionSkipped?: boolean | null
}

export const CARD_IMAGE_SIZES = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw'
const THUMB_IMAGE_SIZES = '96px'
const CARD_IMAGE_WIDTH = 900
const THUMB_IMAGE_WIDTH = 480

export function mediaSizeUrl(size?: MediaSizeLike | null): string | null {
  if (!size) return null
  if (size.url) return size.url
  if (size.filename) return `/api/media/file/${size.filename}`
  return null
}

function mediaCardUrl(media?: MediaLike | null): string | null {
  if (!media) return null
  return media.cardUrl || mediaSizeUrl(media.sizes?.card) || null
}

function mediaThumbUrl(media?: MediaLike | null): string | null {
  if (!media) return null
  return media.thumbUrl || mediaSizeUrl(media.sizes?.thumb) || null
}

export function mediaDisplayUrl(media?: MediaLike | null, size: MediaSizeName = 'full'): string | null {
  if (!media) return null
  if (size === 'thumb') return mediaThumbUrl(media) || mediaCardUrl(media) || media.url || null
  if (size === 'card') return mediaCardUrl(media) || mediaThumbUrl(media) || media.url || null
  return media.url || null
}

export function mediaSrcSet(media?: MediaLike | null, size: MediaSizeName = 'full'): string | undefined {
  if (!media || size === 'full' || isVideoMedia(media)) return undefined
  const thumb = mediaThumbUrl(media)
  const card = mediaCardUrl(media)
  if (thumb && card && thumb !== card) return `${thumb} ${THUMB_IMAGE_WIDTH}w, ${card} ${CARD_IMAGE_WIDTH}w`
  return undefined
}

export function mediaImageSizes(size: MediaSizeName = 'full'): string | undefined {
  if (size === 'thumb') return THUMB_IMAGE_SIZES
  if (size === 'card') return CARD_IMAGE_SIZES
  return undefined
}

export type MediaFileLike = {
  name?: string | null
  type?: string | null
  size?: number | null
}

function extensionOf(value: string | null | undefined): string {
  if (!value) return ''
  const clean = value.split('?')[0]?.split('#')[0] || ''
  const base = clean.split('/').pop() || clean
  const dot = base.lastIndexOf('.')
  if (dot < 0) return ''
  return base.slice(dot + 1).toLowerCase()
}

export function isVideoMedia(media?: MediaLike | null): boolean {
  if (!media) return false
  if (media.mimeType?.startsWith('video/')) return true
  const extension = extensionOf(media.filename) || extensionOf(media.name) || extensionOf(media.url)
  return VIDEO_EXTENSIONS.has(extension)
}

export function videoPreviewSrc(url?: string | null): string | undefined {
  if (!url) return undefined
  if (url.includes('#')) return url
  return `${url}#t=0.001`
}

function stillImageUrl(url?: string | null, mimeType?: string | null): string | null {
  if (!url) return null
  if (mimeType?.startsWith('video/')) return null
  if (mimeType?.startsWith('image/')) return url
  if (isVideoMedia({ url, filename: url, mimeType })) return null
  return url
}

export function videoPosterUrl(media?: MediaLike | null): string | null {
  if (!media || !isVideoMedia(media)) return null
  const thumb = media.thumbUrl || mediaSizeUrl(media.sizes?.thumb)
  const card = media.cardUrl || mediaSizeUrl(media.sizes?.card)
  return (
    stillImageUrl(thumb, media.sizes?.thumb?.mimeType) ||
    stillImageUrl(card, media.sizes?.card?.mimeType)
  )
}

function posterFilenameStem(value?: string | null): string {
  if (!value) return ''
  const clean = value.split('?')[0]?.split('#')[0] || ''
  const base = clean.split('/').pop() || clean
  return base.replace(/\.[^.]+$/, '').toLowerCase()
}

function siblingPosterStill<T extends MediaLike>(video: T, photos: T[]): T | null {
  const stem = posterFilenameStem(video.filename) || posterFilenameStem(video.name) || posterFilenameStem(video.url)
  if (stem) {
    const named = photos.find((photo) => {
      if (!photo || photo === video || isVideoMedia(photo)) return false
      const photoStem = posterFilenameStem(photo.filename) || posterFilenameStem(photo.name) || posterFilenameStem(photo.url)
      return photoStem === `${stem}-poster` || photoStem.startsWith(`${stem}-poster`)
    })
    if (named) return named
  }
  return photos.find((photo) => photo && photo !== video && !isVideoMedia(photo)) || null
}

export function attachVideoPosters<T extends MediaLike>(photos: T[]): T[] {
  return photos.map((photo) => {
    if (!photo || !isVideoMedia(photo) || videoPosterUrl(photo)) return photo
    const still = siblingPosterStill(photo, photos)
    if (!still) return photo
    const cardUrl = mediaDisplayUrl(still, 'card') || still.url || null
    const thumbUrl = mediaDisplayUrl(still, 'thumb') || cardUrl
    if (!cardUrl && !thumbUrl) return photo
    return {
      ...photo,
      cardUrl: photo.cardUrl || cardUrl,
      thumbUrl: photo.thumbUrl || thumbUrl,
      blurDataURL: photo.blurDataURL || still.blurDataURL || null,
      dominantColor: photo.dominantColor || still.dominantColor || null,
    }
  })
}

export function isVideoFile(file?: MediaFileLike | null): boolean {
  if (!file) return false
  return isVideoMedia({ mimeType: file.type, filename: file.name, name: file.name })
}

function isAllowedVideoMime(mimeType: string | null | undefined): boolean {
  return Boolean(mimeType && VIDEO_MIME_TYPES.has(mimeType))
}

function canonicalMimeType(value: string | null | undefined): string {
  const declared = String(value || '')
    .split(';')[0]
    ?.trim()
    .toLowerCase() || ''
  return MIME_ALIASES[declared] || declared
}

function mimeTypeFromExtension(name: string | null | undefined): string {
  const extension = extensionOf(name)
  return VIDEO_EXTENSION_MIME[extension] || IMAGE_EXTENSION_MIME[extension] || ''
}

export function mimeTypeFromUpload(file: MediaFileLike): string {
  const declared = canonicalMimeType(file.type)
  if (
    declared &&
    !GENERIC_UPLOAD_MIME_TYPES.has(declared) &&
    (SAFE_IMAGE_MIME_TYPES.has(declared) || isAllowedVideoMime(declared))
  ) {
    return declared
  }
  const fromName = mimeTypeFromExtension(file.name)
  if (fromName) return fromName
  if (declared && !GENERIC_UPLOAD_MIME_TYPES.has(declared)) return declared
  return ''
}

export function isAllowedStudioMedia(file: MediaFileLike): boolean {
  const extension = extensionOf(file.name)
  if (BLOCKED_UPLOAD_EXTENSIONS.has(extension)) return false
  const declared = canonicalMimeType(file.type)
  if (declared.includes('svg') || declared === 'text/html' || declared === 'application/xhtml+xml') return false
  const mimeType = mimeTypeFromUpload(file)
  if (SAFE_IMAGE_MIME_TYPES.has(mimeType)) return true
  return isAllowedVideoMime(mimeType)
}

export function studioMediaMaxBytes(file: MediaFileLike): number {
  return isVideoFile(file) ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES
}

export function validateStudioMediaFile(file: MediaFileLike): string | null {
  if (!isAllowedStudioMedia(file)) return MEDIA_TYPE_ERROR
  if (isVideoFile(file) && (file.size || 0) > VIDEO_MAX_BYTES) return VIDEO_SIZE_ERROR
  if (!isVideoFile(file) && (file.size || 0) > IMAGE_MAX_BYTES) return IMAGE_SIZE_ERROR
  return null
}

export function validateStudioMediaFiles(files: MediaFileLike[]): string | null {
  for (const file of files) {
    const error = validateStudioMediaFile(file)
    if (error) return error
  }
  return null
}

export function firstImageMedia<T extends MediaLike>(items: Array<T | null | undefined> | null | undefined): T | null {
  if (!items) return null
  for (const item of items) {
    if (item && !isVideoMedia(item)) return item
  }
  return null
}

export function shareImageUrl(items: Array<MediaLike | null | undefined> | null | undefined): string | null {
  return firstImageMedia(items)?.url || null
}
