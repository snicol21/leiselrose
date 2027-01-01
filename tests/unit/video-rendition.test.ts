import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveFfmpegBinary, runFfmpeg } from '../../src/lib/ffmpeg-binary'
import {
  isRenditionFilename,
  renditionFilenameForVideo,
  renditionIsWorthKeeping,
  videoInlinePlaybackUrl,
  videoOriginalPlaybackUrl,
  videoRenditionUrl,
} from '../../src/lib/video-rendition'
import { parseFfmpegVideoProbe, renditionScaleFilter, transcodeVideoRendition } from '../../src/lib/video-rendition-server'
import { mediaNeedsRenditionWork } from '../../src/lib/ensure-media-rendition'
import type { Media } from '../../src/payload-types'

describe('video rendition helpers', () => {
  it('builds a stable rendition filename and detects rendition files', () => {
    expect(renditionFilenameForVideo('IMG_0515.mov', 516)).toBe('IMG_0515-rendition.mp4')
    expect(isRenditionFilename('IMG_0515-rendition.mp4')).toBe(true)
    expect(isRenditionFilename('/api/media/file/IMG_0515-rendition.mp4')).toBe(true)
    expect(isRenditionFilename('IMG_0729-rendition-1.mp4')).toBe(true)
    expect(isRenditionFilename('IMG_0515.mov')).toBe(false)
  })

  it('prefers the rendition for inline playback and keeps the original as fallback', () => {
    const media = {
      url: '/api/media/file/IMG_0515.mov',
      mimeType: 'video/quicktime',
      renditionUrl: '/api/media/file/IMG_0515-rendition.mp4',
    }
    expect(videoRenditionUrl(media)).toBe('/api/media/file/IMG_0515-rendition.mp4')
    expect(videoInlinePlaybackUrl(media)).toBe('/api/media/file/IMG_0515-rendition.mp4')
    expect(videoOriginalPlaybackUrl(media)).toBe('/api/media/file/IMG_0515.mov')
    expect(videoInlinePlaybackUrl({ url: '/api/media/file/IMG_0515.mov' })).toBe('/api/media/file/IMG_0515.mov')
  })

  it('keeps a rendition only when it is at least 30 percent smaller', () => {
    expect(renditionIsWorthKeeping(1000, 700)).toBe(true)
    expect(renditionIsWorthKeeping(1000, 701)).toBe(false)
    expect(renditionIsWorthKeeping(7913991, 1852939)).toBe(true)
  })

  it('asks for rendition work only on unfinished original clips', () => {
    const clip = {
      id: 1,
      alt: 'Clip',
      mimeType: 'video/mp4',
      filename: 'clip.mp4',
      url: '/api/media/file/clip.mp4',
      updatedAt: '',
      createdAt: '',
    } as Media
    expect(mediaNeedsRenditionWork(clip)).toBe(true)
    expect(mediaNeedsRenditionWork({ ...clip, renditionUrl: '/api/media/file/clip-rendition.mp4' })).toBe(false)
    expect(mediaNeedsRenditionWork({ ...clip, renditionFilename: 'clip-rendition.mp4' })).toBe(false)
    expect(mediaNeedsRenditionWork({ ...clip, renditionSkipped: true })).toBe(false)
    expect(mediaNeedsRenditionWork({ ...clip, filename: 'clip-rendition.mp4', mimeType: 'video/mp4' })).toBe(false)
    expect(mediaNeedsRenditionWork({ ...clip, mimeType: 'image/jpeg', filename: 'set.jpg' })).toBe(false)
  })
})

describe('ffmpeg rendition probe and scale', () => {
  it('reads color, fps, and rotation from ffmpeg info output', () => {
    const info = `
      Stream #0:0: Video: h264, yuv420p(tv, bt2020nc/bt2020/arib-std-b67, progressive), 1920x1080, 30 fps
      Side data:
        displaymatrix: rotation of -90.00 degrees
    `
    expect(parseFfmpegVideoProbe(info)).toEqual({
      width: 1920,
      height: 1080,
      fps: 30,
      rotation: -90,
      colorRange: 'tv',
      colorSpace: 'bt2020nc',
      colorPrimaries: 'bt2020',
      colorTransfer: 'arib-std-b67',
    })
  })

  it('caps frame rate only above 60fps and never upscales', () => {
    expect(renditionScaleFilter({ width: 1920, height: 1080, fps: 30, rotation: 0 })).toContain('1080')
    expect(renditionScaleFilter({ width: 1920, height: 1080, fps: 30, rotation: 0 })).not.toContain('fps=')
    expect(renditionScaleFilter({ width: 1920, height: 1080, fps: 120, rotation: 0 })).toContain('fps=60')
  })
})

describe('ffmpeg rendition transcode', () => {
  it('writes a muted 1080 long-edge mp4 from a larger source clip', async () => {
    const binary = await resolveFfmpegBinary()
    expect(binary).toBeTruthy()
    if (!binary) throw new Error('Expected an ffmpeg binary')
    const workDir = await mkdtemp(path.join(tmpdir(), 'lr-rendition-test-'))
    const sourcePath = path.join(workDir, 'source.mp4')
    try {
      await runFfmpeg(binary, [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-f',
        'lavfi',
        '-i',
        'testsrc=size=1920x1080:rate=30',
        '-t',
        '1',
        '-c:v',
        'libx264',
        '-b:v',
        '8M',
        '-pix_fmt',
        'yuv420p',
        sourcePath,
      ])
      const source = await readFile(sourcePath)
      const rendition = await transcodeVideoRendition(source, 'source.mp4')
      expect(rendition).toBeTruthy()
      expect(rendition?.width).toBe(1080)
      expect(rendition?.height).toBe(608)
      expect(rendition?.filesize).toBeGreaterThan(0)
      if (!rendition) throw new Error('Expected a transcoded rendition')
      expect(rendition.filesize).toBeLessThan(source.byteLength)
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => undefined)
    }
  })
})
