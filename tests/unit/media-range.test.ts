import { describe, expect, it } from 'vitest'
import {
  contentRangeHeader,
  mediaFileHeaders,
  parseByteRange,
  partialContentLength,
  unsatisfiedRangeHeader,
} from '../../src/lib/media-range'
import {
  safeServedMediaContentType,
  sanitizeMediaFilename,
  vercelBlobObjectUrl,
  vercelBlobPublicBaseUrl,
} from '../../src/lib/media-filename'

describe('HTTP Range parsing for media files', () => {
  it('treats a missing Range header as a full response', () => {
    expect(parseByteRange(null, 1709519)).toEqual({ type: 'full' })
    expect(parseByteRange('', 1709519)).toEqual({ type: 'full' })
  })

  it('parses the WebKit probe Range bytes=0-1 as partial content', () => {
    expect(parseByteRange('bytes=0-1', 1709519)).toEqual({
      type: 'partial',
      range: { start: 0, end: 1 },
    })
    expect(partialContentLength({ start: 0, end: 1 })).toBe(2)
    expect(contentRangeHeader({ start: 0, end: 1 }, 1709519)).toBe('bytes 0-1/1709519')
  })

  it('supports open ended and suffix ranges', () => {
    expect(parseByteRange('bytes=10-', 100)).toEqual({ type: 'partial', range: { start: 10, end: 99 } })
    expect(parseByteRange('bytes=-10', 100)).toEqual({ type: 'partial', range: { start: 90, end: 99 } })
  })

  it('rejects unsatisfiable or malformed ranges with 416 metadata', () => {
    expect(parseByteRange('bytes=999999999-999999999', 1709519)).toEqual({ type: 'invalid' })
    expect(parseByteRange('bytes=20-10', 100)).toEqual({ type: 'invalid' })
    expect(parseByteRange('items=0-1', 100)).toEqual({ type: 'invalid' })
    expect(unsatisfiedRangeHeader(1709519)).toBe('bytes */1709519')
  })

  it('sets 206 response headers WebKit needs for clip playback', () => {
    const headers = mediaFileHeaders({
      contentType: 'video/mp4',
      contentLength: 2,
      fileSize: 1709519,
      range: { start: 0, end: 1 },
      filename: 'clip.mp4',
    })
    expect(headers.get('Accept-Ranges')).toBe('bytes')
    expect(headers.get('Content-Type')).toBe('video/mp4')
    expect(headers.get('Content-Length')).toBe('2')
    expect(headers.get('Content-Range')).toBe('bytes 0-1/1709519')
    expect(headers.get('Vary')).toBe('Range')
    expect(headers.get('X-Content-Type-Options')).toBe('nosniff')
  })
})

describe('media filename safety', () => {
  it('accepts Payload blob filenames and rejects path traversal', () => {
    expect(sanitizeMediaFilename('1QIyjc_HLS4xIyKqIDVveoQDrWa5hlHp1__IMG_0419.mp4')).toBe(
      '1QIyjc_HLS4xIyKqIDVveoQDrWa5hlHp1__IMG_0419.mp4',
    )
    expect(sanitizeMediaFilename('../secret.mp4')).toBeNull()
    expect(sanitizeMediaFilename('nested/clip.mp4')).toBeNull()
  })

  it('never serves SVG or HTML as an executable browser content type', () => {
    expect(safeServedMediaContentType('photo.svg', 'image/svg+xml')).toBe('application/octet-stream')
    expect(safeServedMediaContentType('page.html', 'text/html')).toBe('application/octet-stream')
    expect(safeServedMediaContentType('clip.mp4', 'video/mp4')).toBe('video/mp4')
    expect(safeServedMediaContentType('set.jpg', 'image/svg+xml')).toBe('image/jpeg')
  })

  it('builds a public Vercel Blob object URL from the store token shape', () => {
    expect(vercelBlobPublicBaseUrl('vercel_blob_rw_abc123_secret')).toBe(
      'https://abc123.public.blob.vercel-storage.com',
    )
    expect(vercelBlobObjectUrl('https://abc123.public.blob.vercel-storage.com', 'clip name.mp4')).toBe(
      'https://abc123.public.blob.vercel-storage.com/clip%20name.mp4',
    )
  })
})
