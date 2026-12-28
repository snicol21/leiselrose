import {
  isAllowedStudioMedia,
  mimeTypeFromUpload,
  studioMediaMaxBytes,
  validateStudioMediaFile,
  type MediaFileLike,
} from './media'
import { vercelBlobPublicBaseUrl } from './media-filename'

export const STUDIO_BLOB_UPLOAD_PATH = '/api/studio/media/blob'
const STUDIO_BLOB_PREFIX = 'studio/'

export type StudioDirectMediaRef = {
  url: string
  pathname: string
  filename: string
  mimeType: string
  size: number
  poster?: StudioDirectMediaRef | null
}

export type StudioBlobClientPayload = {
  filename: string
  mimeType: string
  size: number
}

export function studioBlobReadWriteToken(): string {
  return process.env.BLOB_READ_WRITE_TOKEN?.trim() || ''
}

export function studioDirectUploadEnabled(): boolean {
  return Boolean(studioBlobReadWriteToken())
}

export function parseStudioBlobClientPayload(value: string | null | undefined): StudioBlobClientPayload | null {
  if (!value) return null
  try {
    const parsed = JSON.parse(value) as Partial<StudioBlobClientPayload>
    const filename = String(parsed.filename || '').trim()
    const mimeType = String(parsed.mimeType || '').trim()
    const size = Number(parsed.size)
    if (!filename || !Number.isFinite(size) || size < 0) return null
    return { filename, mimeType, size }
  } catch {
    return null
  }
}

export function studioBlobPathname(file: MediaFileLike, nonce = 'file'): string {
  const mimeType = mimeTypeFromUpload(file)
  const extension =
    mimeType === 'image/jpeg'
      ? 'jpg'
      : mimeType === 'image/png'
        ? 'png'
        : mimeType === 'image/webp'
          ? 'webp'
          : mimeType === 'image/gif'
            ? 'gif'
            : mimeType === 'image/heic'
              ? 'heic'
              : mimeType === 'image/heif'
                ? 'heif'
                : mimeType === 'video/mp4'
                  ? 'mp4'
                  : mimeType === 'video/quicktime'
                    ? 'mov'
                    : mimeType === 'video/webm'
                      ? 'webm'
                      : 'bin'
  const raw = String(file.name || `upload.${extension}`)
    .split('/')
    .pop()
    ?.replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const safe = raw && raw !== '.' && raw !== '..' ? raw : `upload.${extension}`
  const withExt = safe.includes('.') ? safe : `${safe}.${extension}`
  return `${STUDIO_BLOB_PREFIX}${nonce}-${withExt}`.slice(0, 180)
}

export function studioBlobTokenConstraints(pathname: string, clientPayload: string | null) {
  if (!pathname.startsWith(STUDIO_BLOB_PREFIX) || pathname.includes('..') || pathname.includes('\\')) {
    throw new Error('Choose a valid studio upload path.')
  }
  const payload = parseStudioBlobClientPayload(clientPayload)
  if (!payload) throw new Error('Choose a photo or a short MP4, MOV, or WebM clip.')
  const file = {
    name: payload.filename || pathname,
    type: payload.mimeType,
    size: payload.size,
  }
  const mediaError = validateStudioMediaFile(file)
  if (mediaError) throw new Error(mediaError)
  if (!isAllowedStudioMedia({ name: pathname, type: payload.mimeType, size: payload.size })) {
    throw new Error('Choose a photo or a short MP4, MOV, or WebM clip.')
  }
  const mimeType = mimeTypeFromUpload(file)
  return {
    allowedContentTypes: [mimeType, payload.mimeType].filter(Boolean),
    maximumSizeInBytes: studioMediaMaxBytes(file),
    addRandomSuffix: true,
    tokenPayload: JSON.stringify({
      filename: payload.filename,
      mimeType,
      size: payload.size,
    }),
  }
}

export function isTrustedStudioBlobUrl(url: string, token = studioBlobReadWriteToken()): boolean {
  const baseUrl = vercelBlobPublicBaseUrl(token)
  if (!baseUrl) return false
  try {
    const parsed = new URL(url)
    const expected = new URL(baseUrl)
    return parsed.protocol === expected.protocol && parsed.host === expected.host
  } catch {
    return false
  }
}

export function parseStudioDirectMediaRef(value: unknown): StudioDirectMediaRef | null {
  if (!value || typeof value !== 'object') return null
  const item = value as Partial<StudioDirectMediaRef>
  const url = String(item.url || '').trim()
  const pathname = String(item.pathname || '').trim()
  const filename = String(item.filename || '').trim()
  const mimeType = mimeTypeFromUpload({ name: filename, type: item.mimeType, size: item.size })
  const size = Number(item.size)
  if (!url || !pathname || !filename || !Number.isFinite(size) || size <= 0) return null
  const file = { name: filename, type: mimeType, size }
  if (validateStudioMediaFile(file)) return null
  if (!isTrustedStudioBlobUrl(url)) return null
  const poster = item.poster == null ? null : parseStudioDirectMediaRef(item.poster)
  if (item.poster != null && !poster) return null
  return { url, pathname, filename, mimeType, size, poster }
}

export function parseStudioDirectMediaList(value: unknown): StudioDirectMediaRef[] | null {
  if (!Array.isArray(value)) return null
  const media: StudioDirectMediaRef[] = []
  for (const item of value) {
    const parsed = parseStudioDirectMediaRef(item)
    if (!parsed) return null
    media.push(parsed)
  }
  return media
}
