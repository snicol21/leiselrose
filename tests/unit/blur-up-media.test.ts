import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SetMedia } from '../../src/components/SetMedia'
import { mediaPlaceholderClass, mediaPlaceholderStyle } from '../../src/components/BlurUpMedia'

const ROOT = path.resolve(__dirname, '../..')
const SET_MEDIA = readFileSync(path.join(ROOT, 'src/components/SetMedia.tsx'), 'utf8')
const BLUR_UP = readFileSync(path.join(ROOT, 'src/components/BlurUpMedia.tsx'), 'utf8')
const AUTO_PLAY = readFileSync(path.join(ROOT, 'src/components/AutoPlayVideo.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const PHOTO_VIEWER = readFileSync(path.join(ROOT, 'src/components/PhotoViewer.tsx'), 'utf8')

describe('blur-up media rendering', () => {
  it('shows a stored blur placeholder behind lookbook photos', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: {
          url: '/media/peach.jpg',
          alt: 'Peach set',
          mimeType: 'image/jpeg',
          blurDataURL: 'data:image/webp;base64,abc',
          dominantColor: '#F4B2A1',
        },
        className: 'card-photo',
        display: 'card',
      }),
    )
    expect(html).toContain('set-media-placeholder')
    expect(html).toContain('data:image/webp;base64,abc')
    expect(html).toContain('card-photo')
    expect(html).toContain('<img')
    expect(html).not.toContain('is-shimmer')
  })

  it('uses the brand shimmer when a photo has no placeholder yet', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: { url: '/media/peach.jpg', alt: 'Peach set', mimeType: 'image/jpeg' },
        className: 'card-photo',
      }),
    )
    expect(html).toContain('set-media-placeholder is-shimmer')
    expect(html).toContain('<img')
  })

  it('keeps video posters and shows the blur until the first frame can play', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: {
          url: '/media/shine.mp4',
          alt: 'Shine clip',
          mimeType: 'video/mp4',
          filename: 'shine.mp4',
          thumbUrl: '/media/shine-thumb.jpg',
          renditionUrl: '/media/shine-rendition.mp4',
          blurDataURL: 'data:image/webp;base64,abc',
          dominantColor: '#C9897A',
        },
        className: 'card-photo',
        display: 'card',
      }),
    )
    expect(html).toContain('<video')
    expect(html).toContain('poster="/media/shine-thumb.jpg"')
    expect(html).toContain('set-media-placeholder')
    expect(html).toContain('url(&quot;/media/shine-thumb.jpg&quot;)')
    expect(html).toContain('video-badge')
  })

  it('maps placeholder helpers and fade timing without layout changes', () => {
    expect(mediaPlaceholderClass({})).toContain('is-shimmer')
    expect(mediaPlaceholderStyle({ dominantColor: '#F4B2A1' })).toEqual({ backgroundColor: '#F4B2A1' })
    expect(SET_MEDIA).toContain('BlurUpImage')
    expect(BLUR_UP).toContain('setReadySrc(src)')
    expect(AUTO_PLAY).toContain('loadeddata')
    expect(AUTO_PLAY).toContain('BlurUpFrame')
    expect(GLOBALS).toContain('opacity 280ms')
    expect(GLOBALS).toContain('prefers-reduced-motion: reduce')
    expect(GLOBALS).toContain('#0B0A0C')
    expect(GLOBALS).toContain('244 178 161')
    expect(PHOTO_VIEWER).toContain('photo-viewer-placeholder')
    expect(PHOTO_VIEWER).toContain('poster={videoPosterUrl(item) || undefined}')
  })

  it('keeps placeholder sources free of em dashes', () => {
    expect(SET_MEDIA.includes('\u2014')).toBe(false)
    expect(BLUR_UP.includes('\u2014')).toBe(false)
    expect(AUTO_PLAY.includes('\u2014')).toBe(false)
  })
})
