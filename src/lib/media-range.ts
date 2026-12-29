export type ByteRange = {
  start: number
  end: number
}

export type RangeParseResult =
  | { type: 'full' }
  | { type: 'partial'; range: ByteRange }
  | { type: 'invalid' }

const RANGE_PATTERN = /^bytes=(\d*)-(\d*)$/i

export function parseByteRange(rangeHeader: string | null | undefined, fileSize: number): RangeParseResult {
  if (!rangeHeader) return { type: 'full' }
  if (!Number.isFinite(fileSize) || fileSize < 0) return { type: 'invalid' }

  const trimmed = rangeHeader.trim()
  const match = RANGE_PATTERN.exec(trimmed)
  if (!match) return { type: 'invalid' }

  const startRaw = match[1] ?? ''
  const endRaw = match[2] ?? ''
  if (!startRaw && !endRaw) return { type: 'invalid' }

  if (!startRaw) {
    const suffix = Number(endRaw)
    if (!Number.isInteger(suffix) || suffix <= 0) return { type: 'invalid' }
    if (fileSize === 0) return { type: 'invalid' }
    const start = Math.max(fileSize - suffix, 0)
    return { type: 'partial', range: { start, end: fileSize - 1 } }
  }

  const start = Number(startRaw)
  if (!Number.isInteger(start) || start < 0) return { type: 'invalid' }
  if (start >= fileSize) return { type: 'invalid' }

  const end = endRaw ? Number(endRaw) : fileSize - 1
  if (!Number.isInteger(end) || end < start) return { type: 'invalid' }
  return { type: 'partial', range: { start, end: Math.min(end, fileSize - 1) } }
}

export function contentRangeHeader(range: ByteRange, fileSize: number): string {
  return `bytes ${range.start}-${range.end}/${fileSize}`
}

export function unsatisfiedRangeHeader(fileSize: number): string {
  return `bytes */${fileSize}`
}

export function partialContentLength(range: ByteRange): number {
  return range.end - range.start + 1
}

const MEDIA_FILE_CACHE_CONTROL = 'public, max-age=31536000'
const MEDIA_FILE_CDN_CACHE_CONTROL = 'public, max-age=31536000, immutable'

// Studio blob uploads get a random suffix, stored as <random>__<name>.
// Those names are unguessable and change when a photo is replaced, so the CDN
// can keep them. Plain names such as IMG_0515.mov can be guessed and are left
// uncached at the CDN.
const RANDOM_SUFFIX_FILENAME = /^[A-Za-z0-9_-]{20,}__/

export function mediaFilenameIsUnguessable(filename?: string | null): boolean {
  const value = String(filename || '')
    .split('?')[0]
    ?.split('#')[0]
    ?.split('/')
    .pop()
  return Boolean(value && RANDOM_SUFFIX_FILENAME.test(value))
}

export function mediaFileHeaders(options: {
  contentType: string
  contentLength: number
  fileSize: number
  range?: ByteRange | null
  filename?: string | null
}): Headers {
  const headers = new Headers()
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Content-Type', options.contentType)
  headers.set('Content-Length', String(options.contentLength))
  headers.set('Cache-Control', MEDIA_FILE_CACHE_CONTROL)
  if (mediaFilenameIsUnguessable(options.filename)) {
    headers.set('CDN-Cache-Control', MEDIA_FILE_CDN_CACHE_CONTROL)
    headers.set('Vercel-CDN-Cache-Control', MEDIA_FILE_CDN_CACHE_CONTROL)
  }
  headers.set('Vary', 'Range')
  headers.set('X-Content-Type-Options', 'nosniff')
  if (options.filename) {
    headers.set('Content-Disposition', `inline; filename="${options.filename.replace(/"/g, '')}"`)
  }
  if (options.range) {
    headers.set('Content-Range', contentRangeHeader(options.range, options.fileSize))
  }
  return headers
}
