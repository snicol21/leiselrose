import { describe, expect, it } from 'vitest'
import {
  CARD_IMAGE_SIZES,
  attachVideoPosters,
  firstImageMedia,
  isAllowedStudioMedia,
  isVideoFile,
  isVideoMedia,
  MEDIA_FILE_ACCEPT,
  mediaDisplayUrl,
  mediaSrcSet,
  mimeTypeFromUpload,
  shareImageUrl,
  validateStudioMediaFile,
  validateStudioMediaFiles,
  VIDEO_MAX_BYTES,
  VIDEO_SIZE_ERROR,
  videoPosterUrl,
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
    expect(MEDIA_FILE_ACCEPT).toBe(
      'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm',
    )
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
    expect(isAllowedStudioMedia({ name: 'xss.svg', type: 'image/svg+xml', size: 1200 })).toBe(false)
    expect(isAllowedStudioMedia({ name: 'xss.svg', type: '', size: 1200 })).toBe(false)
    expect(validateStudioMediaFile({ name: 'page.html', type: 'text/html', size: 1200 })).toBe(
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
    expect(mimeTypeFromUpload({ name: 'IMG_1234.HEIC', type: 'application/octet-stream' })).toBe('image/heic')
    expect(isVideoFile({ name: 'clip.mov', type: '' })).toBe(true)
    expect(isAllowedStudioMedia({ name: 'notes.pdf', type: '', size: 1200 })).toBe(false)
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

  it('prefers Payload card and thumb sizes for list images and falls back to the original url', () => {
    const photo = {
      url: '/api/media/file/set.jpg',
      cardUrl: '/api/media/file/set-900x1200.jpg',
      thumbUrl: '/api/media/file/set-480x640.jpg',
      mimeType: 'image/jpeg',
    }
    expect(mediaDisplayUrl(photo, 'card')).toBe('/api/media/file/set-900x1200.jpg')
    expect(mediaDisplayUrl(photo, 'thumb')).toBe('/api/media/file/set-480x640.jpg')
    expect(mediaDisplayUrl(photo, 'full')).toBe('/api/media/file/set.jpg')
    expect(mediaDisplayUrl({ url: '/api/media/file/set.jpg' }, 'card')).toBe('/api/media/file/set.jpg')
    expect(mediaSrcSet(photo, 'card')).toBe(
      '/api/media/file/set-480x640.jpg 480w, /api/media/file/set-900x1200.jpg 900w',
    )
    expect(CARD_IMAGE_SIZES).toBe('(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw')
  })

  it('returns a still poster for video thumbs only when a separate image URL exists', () => {
    expect(
      videoPosterUrl({
        url: '/api/media/file/clip.mp4',
        mimeType: 'video/mp4',
        filename: 'clip.mp4',
      }),
    ).toBeNull()
    expect(
      videoPosterUrl({
        url: '/api/media/file/clip.mp4',
        mimeType: 'video/mp4',
        thumbUrl: '/api/media/file/clip.mp4',
      }),
    ).toBeNull()
    expect(
      videoPosterUrl({
        url: '/api/media/file/clip.mp4',
        mimeType: 'video/mp4',
        thumbUrl: '/api/media/file/clip-480x640.jpg',
        sizes: { thumb: { url: '/api/media/file/clip-480x640.jpg', mimeType: 'image/jpeg' } },
      }),
    ).toBe('/api/media/file/clip-480x640.jpg')
    expect(videoPosterUrl({ url: '/api/media/file/set.jpg', mimeType: 'image/jpeg' })).toBeNull()
  })

  it('copies a sibling still onto a video so cards can render a poster image', () => {
    const photos = attachVideoPosters([
      {
        url: '/api/media/file/clip.mp4',
        mimeType: 'video/mp4',
        filename: 'clip.mp4',
      },
      {
        url: '/api/media/file/clip-poster.jpg',
        mimeType: 'image/jpeg',
        filename: 'clip-poster.jpg',
        cardUrl: '/api/media/file/clip-poster-900x1200.jpg',
        thumbUrl: '/api/media/file/clip-poster-480x640.jpg',
      },
    ])
    expect(photos[0]?.cardUrl).toBe('/api/media/file/clip-poster-900x1200.jpg')
    expect(photos[0]?.thumbUrl).toBe('/api/media/file/clip-poster-480x640.jpg')
    expect(videoPosterUrl(photos[0])).toBe('/api/media/file/clip-poster-480x640.jpg')
  })
})
