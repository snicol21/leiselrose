import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
import {
  dominantColorFromRgb,
  generateMediaPlaceholder,
  isBlurDataURL,
  isDominantColor,
  PLACEHOLDER_MAX_EDGE,
} from '../../src/lib/media-placeholder'
import { posterFilenameForVideo } from '../../src/lib/video-poster-server'
import { mediaNeedsPlaceholderWork } from '../../src/lib/ensure-media-placeholder'
import { attachVideoPosters } from '../../src/lib/media'
import type { Media } from '../../src/payload-types'

async function sampleJpeg(): Promise<Buffer> {
  return sharp({
    create: {
      width: 80,
      height: 100,
      channels: 3,
      background: { r: 244, g: 178, b: 161 },
    },
  })
    .jpeg()
    .toBuffer()
}

describe('media placeholder generation', () => {
  it('builds a tiny webp blur data URL and a dominant color', async () => {
    const placeholder = await generateMediaPlaceholder(await sampleJpeg())
    expect(isBlurDataURL(placeholder.blurDataURL)).toBe(true)
    expect(placeholder.blurDataURL.startsWith('data:image/webp;base64,')).toBe(true)
    expect(isDominantColor(placeholder.dominantColor)).toBe(true)
    expect(placeholder.dominantColor).toMatch(/^#[0-9A-F]{6}$/)

    const decoded = Buffer.from(placeholder.blurDataURL.split(',')[1] || '', 'base64')
    const meta = await sharp(decoded).metadata()
    expect(meta.format).toBe('webp')
    expect(Math.max(meta.width || 0, meta.height || 0)).toBeLessThanOrEqual(PLACEHOLDER_MAX_EDGE)
  })

  it('rejects empty buffers and invalid stored values', async () => {
    await expect(generateMediaPlaceholder(Buffer.alloc(0))).rejects.toThrow('empty file')
    expect(isBlurDataURL('https://example.com/photo.jpg')).toBe(false)
    expect(isDominantColor('peach')).toBe(false)
    expect(dominantColorFromRgb({ r: 11, g: 10, b: 12 })).toBe('#0B0A0C')
  })
})

describe('placeholder backfill helpers', () => {
  it('names generated posters from the clip filename', () => {
    expect(posterFilenameForVideo('ITEST Lookbook Clip.mp4', 9)).toBe('ITEST-Lookbook-Clip-poster.jpg')
  })

  it('treats missing blur data or a missing video poster as unfinished work', () => {
    const photo = {
      id: 1,
      alt: 'Set',
      mimeType: 'image/jpeg',
      filename: 'set.jpg',
      blurDataURL: 'data:image/webp;base64,abc',
      dominantColor: '#F4B2A1',
    } as Media
    expect(mediaNeedsPlaceholderWork(photo)).toBe(false)
    expect(mediaNeedsPlaceholderWork({ ...photo, blurDataURL: null })).toBe(true)

    const clip = {
      id: 2,
      alt: 'Clip',
      mimeType: 'video/mp4',
      filename: 'clip.mp4',
      blurDataURL: 'data:image/webp;base64,abc',
      dominantColor: '#F4B2A1',
    } as Media
    expect(mediaNeedsPlaceholderWork(clip)).toBe(true)
    expect(
      mediaNeedsPlaceholderWork({
        ...clip,
        sizes: { thumb: { url: '/media/clip-thumb.jpg', mimeType: 'image/jpeg', filename: 'clip-thumb.jpg' } },
      }),
    ).toBe(false)
  })

  it('copies a sibling still placeholder onto a video that has none', () => {
    const photos = attachVideoPosters([
      {
        url: '/media/clip.mp4',
        mimeType: 'video/mp4',
        filename: 'clip.mp4',
      },
      {
        url: '/media/clip-poster.jpg',
        mimeType: 'image/jpeg',
        filename: 'clip-poster.jpg',
        blurDataURL: 'data:image/webp;base64,abc',
        dominantColor: '#C9897A',
      },
    ])
    expect(photos[0]?.blurDataURL).toBe('data:image/webp;base64,abc')
    expect(photos[0]?.dominantColor).toBe('#C9897A')
  })
})
