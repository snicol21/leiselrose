import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SetMedia } from '../../src/components/SetMedia'
import { videoPreviewSrc } from '../../src/lib/media'

const ROOT = path.resolve(__dirname, '../..')
const SET_MEDIA = readFileSync(path.join(ROOT, 'src/components/SetMedia.tsx'), 'utf8')
const AUTO_PLAY_VIDEO = readFileSync(path.join(ROOT, 'src/components/AutoPlayVideo.tsx'), 'utf8')

const clip = {
  url: '/media/shine.mp4',
  alt: 'Shine clip',
  mimeType: 'video/mp4',
  filename: 'shine.mp4',
}

function renderMedia(display: 'full' | 'card' | 'thumb') {
  return renderToStaticMarkup(
    createElement(SetMedia, {
      media: clip,
      className: display === 'thumb' ? 'set-row-thumb' : 'card-photo',
      display,
    }),
  )
}

function videoTag(html: string) {
  const match = html.match(/<video\b[^>]*>/)
  expect(match, 'expected a video element').toBeTruthy()
  return match?.[0] ?? ''
}

describe('videoPreviewSrc', () => {
  it('appends #t=0.001 so Safari paints the first frame', () => {
    expect(videoPreviewSrc('/media/shine.mp4')).toBe('/media/shine.mp4#t=0.001')
    expect(videoPreviewSrc('/api/media/file/clip.mov?download=1')).toBe(
      '/api/media/file/clip.mov?download=1#t=0.001',
    )
  })

  it('leaves an existing hash alone and skips empty urls', () => {
    expect(videoPreviewSrc('/media/shine.mp4#t=1.5')).toBe('/media/shine.mp4#t=1.5')
    expect(videoPreviewSrc('')).toBeUndefined()
    expect(videoPreviewSrc(null)).toBeUndefined()
    expect(videoPreviewSrc(undefined)).toBeUndefined()
  })
})

describe('SetMedia video playback', () => {
  it('autoplays muted inline looping clips on full and card displays', () => {
    for (const display of ['full', 'card'] as const) {
      const html = renderToStaticMarkup(
        createElement(SetMedia, {
          media: display === 'card' ? { ...clip, renditionUrl: '/media/shine-rendition.mp4' } : clip,
          className: 'card-photo',
          display,
        }),
      )
      const tag = videoTag(html)
      expect(tag).not.toContain('src="/media/shine.mp4#t=0.001"')
      expect(tag).toMatch(/\bmuted\b/)
      expect(tag).toMatch(/\bplaysInline\b|\bplaysinline\b/)
      expect(tag).toMatch(/\bloop\b/)
      expect(tag).toMatch(/\bautoPlay\b|\bautoplay\b/)
      expect(tag).toContain('preload="none"')
    }
  })

  it('keeps home and lookbook cards on the poster when a rendition is missing', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: { ...clip, cardUrl: '/media/shine-card.jpg', thumbUrl: '/media/shine-thumb.jpg' },
        className: 'card-photo',
        display: 'card',
      }),
    )
    expect(html).toContain('<img')
    expect(html).toContain('src="/media/shine-thumb.jpg"')
    expect(html).not.toContain('<video')
    expect(html).not.toContain('/media/shine.mp4')
  })

  it('keeps tiny thumbnails paused on the first frame', () => {
    const tag = videoTag(renderMedia('thumb'))
    expect(tag).toContain('src="/media/shine.mp4#t=0.001"')
    expect(tag).toMatch(/\bmuted\b/)
    expect(tag).toMatch(/\bplaysInline\b|\bplaysinline\b/)
    expect(tag).toContain('preload="metadata"')
    expect(tag).not.toMatch(/\bautoPlay\b|\bautoplay\b/)
  })

  it('renders a still image for video thumbs when a poster URL exists', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: { ...clip, thumbUrl: '/media/shine-thumb.jpg' },
        className: 'set-row-thumb',
        display: 'thumb',
      }),
    )
    expect(html).toContain('<img')
    expect(html).toContain('src="/media/shine-thumb.jpg"')
    expect(html).not.toContain('<video')
    expect(html).toContain('video-badge')
  })

  it('plays the compressed rendition inline and keeps the original as fallback', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: {
          ...clip,
          renditionUrl: '/media/shine-rendition.mp4',
        },
        className: 'card-photo',
        display: 'card',
      }),
    )
    expect(SET_MEDIA).toContain('videoInlinePlaybackUrl(media)')
    expect(SET_MEDIA).toContain('fallbackSrc={fallbackSrc}')
    expect(html).toContain('preload="none"')
    expect(html).not.toContain('src="/media/shine.mp4#t=0.001"')
  })

  it('autoplays muted looping card clips with a still poster fallback', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: {
          ...clip,
          cardUrl: '/media/shine-card.jpg',
          thumbUrl: '/media/shine-thumb.jpg',
          renditionUrl: '/media/shine-rendition.mp4',
        },
        className: 'card-photo',
        display: 'card',
      }),
    )
    const tag = videoTag(html)
    expect(tag).not.toContain('src="/media/shine.mp4#t=0.001"')
    expect(tag).toContain('poster="/media/shine-thumb.jpg"')
    expect(tag).toMatch(/\bmuted\b/)
    expect(tag).toMatch(/\bplaysInline\b|\bplaysinline\b/)
    expect(tag).toMatch(/\bloop\b/)
    expect(tag).toMatch(/\bautoPlay\b|\bautoplay\b/)
    expect(tag).toContain('preload="none"')
    expect(html).toContain('video-badge')
    expect(html).not.toContain('<img')
  })

  it('paints an eager high priority poster image for above the fold video cards', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: {
          ...clip,
          cardUrl: '/media/shine-card.jpg',
          thumbUrl: '/media/shine-thumb.jpg',
          renditionUrl: '/media/shine-rendition.mp4',
        },
        className: 'card-photo',
        display: 'card',
        loading: 'eager',
        fetchPriority: 'high',
      }),
    )
    expect(html).not.toContain('<img')
  })

  it('paints a responsive high priority poster image only for the lookbook LCP card', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: {
          ...clip,
          cardUrl: '/media/shine-card.jpg',
          thumbUrl: '/media/shine-thumb.jpg',
          renditionUrl: '/media/shine-rendition.mp4',
        },
        className: 'card-photo',
        display: 'card',
        loading: 'eager',
        fetchPriority: 'high',
        lcpPoster: true,
      }),
    )
    expect(html).toContain('<img')
    expect(html).toContain('src="/media/shine-thumb.jpg"')
    expect(html).toMatch(/srcSet="\/media\/shine-card.jpg"|srcset="\/media\/shine-card.jpg"/)
    expect(html).toMatch(/fetchPriority="high"|fetchpriority="high"/)
    expect(html).toContain('decoding="sync"')
    expect(html).toContain('<video')
    expect(html).toContain('card-photo')
  })

  it('overlays the lookbook LCP poster on the video box until the clip plays', () => {
    const globals = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
    expect(globals).toContain('.set-media:has(video):has(img) {\n  aspect-ratio: 3 / 4;\n}')
    expect(globals).toContain('.set-media:has(video):has(img) img,\n.set-media:has(video):has(img) video {\n  position: absolute;')
    expect(globals).toContain('.set-media img.is-covered {\n  opacity: 0;')
    expect(AUTO_PLAY_VIDEO).toContain("clipPlaying ? ' is-covered' : ''")
    expect(AUTO_PLAY_VIDEO).toContain("video.addEventListener('playing', markPlaying)")
  })

  it('autoplays gallery and studio thumbs when playback is auto', () => {
    const html = renderToStaticMarkup(
      createElement(SetMedia, {
        media: { ...clip, thumbUrl: '/media/shine-thumb.jpg' },
        className: 'history-thumb',
        display: 'thumb',
        playback: 'auto',
      }),
    )
    const tag = videoTag(html)
    expect(tag).toContain('poster="/media/shine-thumb.jpg"')
    expect(tag).toMatch(/\bmuted\b/)
    expect(tag).toMatch(/\bplaysInline\b|\bplaysinline\b/)
    expect(tag).toMatch(/\bloop\b/)
    expect(tag).toMatch(/\bautoPlay\b|\bautoplay\b/)
    expect(tag).toContain('preload="none"')
    expect(html).not.toContain('<img')
  })

  it('uses AutoPlayVideo and keeps clip bytes off first paint', () => {
    expect(SET_MEDIA).toContain("from './AutoPlayVideo'")
    expect(SET_MEDIA).toContain('videoInlinePlaybackUrl(media)')
    expect(SET_MEDIA).toContain("playback === 'auto' || display !== 'thumb'")
    expect(SET_MEDIA).toContain('poster={poster || undefined}')
    expect(SET_MEDIA).toContain('blurDataURL={media.blurDataURL}')
    expect(AUTO_PLAY_VIDEO).toContain("autoPlay ? (resolvedSrc ? preload : 'none') : 'metadata'")
    expect(AUTO_PLAY_VIDEO).toContain('setActiveSrc(playbackSrc)')
  })

  it('mutes the DOM node, preloads ahead, and plays only while the clip is visible', () => {
    expect(AUTO_PLAY_VIDEO).toContain('video.defaultMuted = true')
    expect(AUTO_PLAY_VIDEO).toContain('video.muted = true')
    expect(AUTO_PLAY_VIDEO).toContain('video.playsInline = true')
    expect(AUTO_PLAY_VIDEO).toContain('clipPreloadRootMargin()')
    expect(AUTO_PLAY_VIDEO).toContain('CLIP_PLAY_ROOT_MARGIN')
    expect(AUTO_PLAY_VIDEO).toContain('CLIP_PAUSE_ROOT_MARGIN')
    expect(AUTO_PLAY_VIDEO).toContain('CLIP_STRICT_ROOT_MARGIN')
    expect(AUTO_PLAY_VIDEO).toContain('afterPageIdle')
    expect(AUTO_PLAY_VIDEO).toContain('enqueueClipDownload')
    expect(AUTO_PLAY_VIDEO).toContain('startClipDownloadNow')
    expect(AUTO_PLAY_VIDEO).toContain("beginDownload(constrained ? 'metadata' : 'auto', true)")
    expect(AUTO_PLAY_VIDEO).toContain('prefersConstrainedMediaNetwork')
    expect(AUTO_PLAY_VIDEO).toContain('video.play().catch(() => {})')
    expect(AUTO_PLAY_VIDEO).toContain('video.pause()')
    expect(AUTO_PLAY_VIDEO).toContain('prefersReducedMotion()')
    expect(AUTO_PLAY_VIDEO).toContain('poster={eagerPoster ? undefined : poster}')
  })

  it('keeps new video sources free of em dashes', () => {
    expect(SET_MEDIA.includes('\u2014')).toBe(false)
    expect(AUTO_PLAY_VIDEO.includes('\u2014')).toBe(false)
  })
})
