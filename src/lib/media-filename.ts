const SAFE_FILENAME = /^[A-Za-z0-9._-]+$/

export function sanitizeMediaFilename(value: string | null | undefined): string | null {
  if (!value) return null
  let decoded = value
  try {
    decoded = decodeURIComponent(value)
  } catch {
    return null
  }
  if (decoded.includes('/') || decoded.includes('\\') || decoded.includes('..')) return null
  if (!decoded || decoded === '.' || decoded === '..') return null
  if (!SAFE_FILENAME.test(decoded)) return null
  return decoded
}

const SAFE_SERVED_MEDIA_TYPES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
])

function mediaContentTypeFromFilename(filename: string): string {
  const extension = filename.split('.').pop()?.toLowerCase() || ''
  if (extension === 'mp4') return 'video/mp4'
  if (extension === 'mov') return 'video/quicktime'
  if (extension === 'webm') return 'video/webm'
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  if (extension === 'png') return 'image/png'
  if (extension === 'webp') return 'image/webp'
  if (extension === 'gif') return 'image/gif'
  if (extension === 'heic') return 'image/heic'
  if (extension === 'heif') return 'image/heif'
  return 'application/octet-stream'
}

export function safeServedMediaContentType(filename: string, declared?: string | null): string {
  const fromName = mediaContentTypeFromFilename(filename)
  if (fromName !== 'application/octet-stream') return fromName
  const normalized = String(declared || '')
    .split(';')[0]
    ?.trim()
    .toLowerCase()
  if (normalized && SAFE_SERVED_MEDIA_TYPES.has(normalized)) return normalized
  return 'application/octet-stream'
}

export function vercelBlobPublicBaseUrl(token: string | null | undefined): string | null {
  const trimmed = token?.trim() || ''
  const storeId = trimmed.match(/^vercel_blob_rw_([a-z\d]+)_[a-z\d]+$/i)?.[1]?.toLowerCase()
  if (!storeId) return process.env.STORAGE_VERCEL_BLOB_BASE_URL?.trim() || null
  return process.env.STORAGE_VERCEL_BLOB_BASE_URL?.trim() || `https://${storeId}.public.blob.vercel-storage.com`
}

export function vercelBlobObjectUrl(baseUrl: string, filename: string): string {
  return `${baseUrl.replace(/\/$/, '')}/${encodeURIComponent(filename)}`
}
