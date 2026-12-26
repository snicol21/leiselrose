import { describe, expect, it } from 'vitest'
import {
  firstImageMedia,
  isAllowedStudioMedia,
  isVideoFile,
  isVideoMedia,
  MEDIA_FILE_ACCEPT,
  mimeTypeFromUpload,
  shareImageUrl,
  validateStudioMediaFile,
  validateStudioMediaFiles,
  VIDEO_MAX_BYTES,
  VIDEO_SIZE_ERROR,
} from '../../src/lib/media'

describe('isVideoMedia', () => {
  it('detects video mime types', () => {
    expect(isVideoMedia({ mimeType: 'video/mp4', url: '/media/clip.bin' })).toBe(true)
    expect(isVideoMedia({ mimeType: 'video/quicktime' })).toBe(true)
    expect(isVideoMedia({ mimeType: 'video/webm' })).toBe(true)
    expect(isVideoMedia({ mimeType: 'image/jpeg', url: '/media/set.jpg' })).toBe(false)
  })

  it('falls back to mp4, mov, and webm extensions', () => {
    expect(isVideoMedia({ url: '/api/media/file/nails.mp4' })).toBe(true)
    expect(isVideoMedia({ filename: 'clip.MOV' })).toBe(true)
    expect(isVideoMedia({ name: 'shine.webm' })).toBe(true)
    expect(isVideoMedia({ url: '/api/media/file/nails.webp' })).toBe(false)
    expect(isVideoMedia(null)).toBe(false)
  })
})

describe('studio media upload validation', () => {
  it('keeps the Camera Roll accept list for photos and short clips', () => {
    expect(MEDIA_FILE_ACCEPT).toBe('image/*,video/mp4,video/quicktime,video/webm')
  })

  it('accepts image uploads and the allowed video mime types', () => {
    expect(isAllowedStudioMedia({ name: 'set.jpg', type: 'image/jpeg', size: 1200 })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'set.heic', type: 'image/heic', size: 1200 })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'set.png', type: 'image/png', size: 1200 })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'set.webp', type: 'image/webp', size: 1200 })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'clip.mp4', type: 'video/mp4', size: 1200 })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'clip.mov', type: 'video/quicktime', size: 1200 })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'clip.webm', type: 'video/webm', size: 1200 })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'clip.mov', type: '', size: 1200 })).toBe(true)
    expect(validateStudioMediaFile({ name: 'notes.pdf', type: 'application/pdf', size: 1200 })).toBe(
      'Choose a photo or a short MP4, MOV, or WebM clip.',
    )
  })

  it('rejects videos larger than 25 MB with a clear error', () => {
    expect(
      validateStudioMediaFile({
        name: 'clip.mp4',
        type: 'video/mp4',
        size: VIDEO_MAX_BYTES + 1,
      }),
    ).toBe(VIDEO_SIZE_ERROR)
    expect(
      validateStudioMediaFile({
        name: 'clip.mp4',
        type: 'video/mp4',
        size: VIDEO_MAX_BYTES,
      }),
    ).toBeNull()
    expect(
      validateStudioMediaFiles([
        { name: 'set.jpg', type: 'image/jpeg', size: VIDEO_MAX_BYTES + 50 },
        { name: 'clip.webm', type: 'video/webm', size: 2048 },
      ]),
    ).toBeNull()
  })

  it('infers iPhone clip mime types when the browser leaves type empty', () => {
    expect(mimeTypeFromUpload({ name: 'IMG_1234.MOV', type: '' })).toBe('video/quicktime')
    expect(mimeTypeFromUpload({ name: 'clip.mp4', type: '' })).toBe('video/mp4')
    expect(isVideoFile({ name: 'clip.mov', type: '' })).toBe(true)
  })

  it('picks the first still image for share cards and skips video-only sets', () => {
    const mixed = [
      { url: '/media/clip.mp4', mimeType: 'video/mp4' },
      { url: '/media/set.jpg', mimeType: 'image/jpeg' },
    ]
    expect(firstImageMedia(mixed)?.url).toBe('/media/set.jpg')
    expect(shareImageUrl(mixed)).toBe('/media/set.jpg')
    expect(shareImageUrl([{ url: '/media/clip.mov', mimeType: 'video/quicktime' }])).toBeNull()
  })
})
