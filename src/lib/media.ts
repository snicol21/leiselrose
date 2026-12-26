export const MEDIA_FILE_ACCEPT = 'image/*,video/mp4,video/quicktime,video/webm'
export const VIDEO_MAX_BYTES = 25 * 1024 * 1024
export const VIDEO_SIZE_ERROR = 'Short videos must be 25 MB or smaller.'
export const MEDIA_TYPE_ERROR = 'Choose a photo or a short MP4, MOV, or WebM clip.'

const VIDEO_MIME_TYPES = new Set(['video/mp4', 'video/quicktime', 'video/webm'])
const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm'])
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

export type MediaLike = {
  mimeType?: string | null
  filename?: string | null
  url?: string | null
  name?: string | null
  focalX?: number | null
  focalY?: number | null
  focalZoom?: number | null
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

export function isVideoFile(file?: MediaFileLike | null): boolean {
  if (!file) return false
  return isVideoMedia({ mimeType: file.type, filename: file.name, name: file.name })
}

export function isAllowedVideoMime(mimeType: string | null | undefined): boolean {
  return Boolean(mimeType && VIDEO_MIME_TYPES.has(mimeType))
}

export function mimeTypeFromUpload(file: MediaFileLike): string {
  const declared = String(file.type || '').trim().toLowerCase()
  if (declared) return declared
  const extension = extensionOf(file.name)
  return VIDEO_EXTENSION_MIME[extension] || IMAGE_EXTENSION_MIME[extension] || 'image/jpeg'
}

export function isAllowedStudioMedia(file: MediaFileLike): boolean {
  const mimeType = mimeTypeFromUpload(file)
  if (mimeType.startsWith('image/')) return true
  return isAllowedVideoMime(mimeType)
}

export function validateStudioMediaFile(file: MediaFileLike): string | null {
  if (!isAllowedStudioMedia(file)) return MEDIA_TYPE_ERROR
  if (isVideoFile(file) && (file.size || 0) > VIDEO_MAX_BYTES) return VIDEO_SIZE_ERROR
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

export function imageMediaSources<T extends MediaLike>(items: T[]): T[] {
  return items.filter((item) => !isVideoMedia(item))
}
