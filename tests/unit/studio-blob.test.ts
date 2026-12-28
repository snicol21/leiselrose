import { afterEach, describe, expect, it } from 'vitest'
import {
  isTrustedStudioBlobUrl,
  parseStudioBlobClientPayload,
  parseStudioDirectMediaList,
  parseStudioDirectMediaRef,
  studioBlobPathname,
  studioBlobTokenConstraints,
} from '../../src/lib/studio-blob'
import {
  IMAGE_MAX_BYTES,
  IMAGE_SIZE_ERROR,
  mimeTypeFromUpload,
  validateStudioMediaFile,
  VIDEO_MAX_BYTES,
} from '../../src/lib/media'

const TOKEN = 'vercel_blob_rw_abc123_secret'
const BASE = 'https://abc123.public.blob.vercel-storage.com'

afterEach(() => {
  delete process.env.BLOB_READ_WRITE_TOKEN
})

describe('iPhone Camera Roll MIME and extension handling', () => {
  it('accepts HEIC, HEIF, empty type, octet-stream, and uppercase MOV names', () => {
    expect(mimeTypeFromUpload({ name: 'IMG_1001.HEIC', type: '' })).toBe('image/heic')
    expect(mimeTypeFromUpload({ name: 'IMG_1002.HEIF', type: 'application/octet-stream' })).toBe('image/heif')
    expect(mimeTypeFromUpload({ name: 'IMG_1003.JPG', type: 'image/jpg' })).toBe('image/jpeg')
    expect(mimeTypeFromUpload({ name: 'IMG_1004.MOV', type: '' })).toBe('video/quicktime')
    expect(mimeTypeFromUpload({ name: 'IMG_1005.MOV', type: 'video/quicktime' })).toBe('video/quicktime')
    expect(validateStudioMediaFile({ name: 'IMG_1001.HEIC', type: '', size: 2_400_000 })).toBeNull()
    expect(validateStudioMediaFile({ name: 'IMG_1004.MOV', type: 'application/octet-stream', size: 8_000_000 })).toBeNull()
    expect(validateStudioMediaFile({ name: 'IMG_1006.PNG', type: '', size: 1_200 })).toBeNull()
  })

  it('still rejects SVG, HTML, and oversized iPhone photos or clips', () => {
    expect(validateStudioMediaFile({ name: 'xss.svg', type: 'image/svg+xml', size: 1200 })).toBe(
      'Choose a photo or a short MP4, MOV, or WebM clip.',
    )
    expect(validateStudioMediaFile({ name: 'note.html', type: '', size: 1200 })).toBe(
      'Choose a photo or a short MP4, MOV, or WebM clip.',
    )
    expect(validateStudioMediaFile({ name: 'notes.pdf', type: '', size: 1200 })).toBe(
      'Choose a photo or a short MP4, MOV, or WebM clip.',
    )
    expect(validateStudioMediaFile({ name: 'huge.jpg', type: 'image/jpeg', size: IMAGE_MAX_BYTES + 1 })).toBe(
      IMAGE_SIZE_ERROR,
    )
    expect(validateStudioMediaFile({ name: 'clip.mov', type: '', size: VIDEO_MAX_BYTES + 1 })).toBe(
      'Short videos must be 25 MB or smaller.',
    )
  })
})

describe('studio blob token constraints', () => {
  it('accepts a valid iPhone photo or clip payload and rejects SVG', () => {
    const photo = studioBlobTokenConstraints(
      'studio/nonce-IMG_1001.HEIC',
      JSON.stringify({ filename: 'IMG_1001.HEIC', mimeType: '', size: 2_400_000 }),
    )
    expect(photo.allowedContentTypes).toContain('image/heic')
    expect(photo.maximumSizeInBytes).toBe(IMAGE_MAX_BYTES)
    expect(photo.addRandomSuffix).toBe(true)

    const clip = studioBlobTokenConstraints(
      'studio/nonce-IMG_1004.MOV',
      JSON.stringify({ filename: 'IMG_1004.MOV', mimeType: 'video/quicktime', size: 8_000_000 }),
    )
    expect(clip.allowedContentTypes).toContain('video/quicktime')
    expect(clip.maximumSizeInBytes).toBe(VIDEO_MAX_BYTES)

    expect(() =>
      studioBlobTokenConstraints(
        'studio/nonce-xss.svg',
        JSON.stringify({ filename: 'xss.svg', mimeType: 'image/svg+xml', size: 1200 }),
      ),
    ).toThrow('Choose a photo or a short MP4, MOV, or WebM clip.')
  })

  it('rejects path traversal and missing client payloads', () => {
    expect(() => studioBlobTokenConstraints('studio/../secret.jpg', '{}')).toThrow()
    expect(() => studioBlobTokenConstraints('other/file.jpg', JSON.stringify({ filename: 'file.jpg', mimeType: 'image/jpeg', size: 12 }))).toThrow(
      'Choose a valid studio upload path.',
    )
    expect(parseStudioBlobClientPayload(null)).toBeNull()
  })

  it('builds a studio pathname from an iPhone filename', () => {
    expect(studioBlobPathname({ name: 'IMG_1004.MOV', type: '' }, 'abc')).toBe('studio/abc-IMG_1004.MOV')
  })
})

describe('studio media registration refs', () => {
  it('accepts a trusted blob URL and rejects foreign hosts', () => {
    process.env.BLOB_READ_WRITE_TOKEN = TOKEN
    expect(isTrustedStudioBlobUrl(`${BASE}/studio/set.jpg`)).toBe(true)
    expect(isTrustedStudioBlobUrl('https://evil.example/studio/set.jpg')).toBe(false)

    const parsed = parseStudioDirectMediaRef({
      url: `${BASE}/studio/IMG_1001.jpg`,
      pathname: 'studio/IMG_1001.jpg',
      filename: 'IMG_1001.jpg',
      mimeType: 'image/jpeg',
      size: 2400,
    })
    expect(parsed?.filename).toBe('IMG_1001.jpg')
    expect(
      parseStudioDirectMediaList([
        {
          url: 'https://evil.example/studio/IMG_1001.jpg',
          pathname: 'studio/IMG_1001.jpg',
          filename: 'IMG_1001.jpg',
          mimeType: 'image/jpeg',
          size: 2400,
        },
      ]),
    ).toBeNull()
  })
})
