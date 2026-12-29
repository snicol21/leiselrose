import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CLIP_DOWNLOAD_CONCURRENCY,
  CLIP_PAUSE_ROOT_MARGIN,
  CLIP_PLAY_ROOT_MARGIN,
  CLIP_PRELOAD_ROOT_MARGIN,
  CLIP_STRICT_ROOT_MARGIN,
  clipDownloadQueueStateForTests,
  enqueueClipDownload,
  prefersConstrainedMediaNetwork,
  releaseClipDownload,
  resetClipDownloadQueueForTests,
  startClipDownloadNow,
} from '../../src/lib/clip-preload'

const ROOT = path.resolve(__dirname, '../..')
const CLIP_PRELOAD = readFileSync(path.join(ROOT, 'src/lib/clip-preload.ts'), 'utf8')
const BLUR_UP = readFileSync(path.join(ROOT, 'src/components/BlurUpMedia.tsx'), 'utf8')
const SET_CARD = readFileSync(path.join(ROOT, 'src/components/SetCard.tsx'), 'utf8')

afterEach(() => {
  resetClipDownloadQueueForTests()
})

describe('clip preload helpers', () => {
  it('looks ahead about two viewports below and one above', () => {
    expect(CLIP_PRELOAD_ROOT_MARGIN).toBe('100% 0px 200% 0px')
    expect(CLIP_PLAY_ROOT_MARGIN).toBe('0px')
    expect(CLIP_PAUSE_ROOT_MARGIN).toBe('100% 0px 100% 0px')
    expect(CLIP_STRICT_ROOT_MARGIN).toBe('80px')
    expect(CLIP_DOWNLOAD_CONCURRENCY).toBe(4)
  })

  it('falls back on Save-Data and slow effective types', () => {
    expect(
      prefersConstrainedMediaNetwork({ connection: { saveData: true, effectiveType: '4g' } } as unknown as Navigator),
    ).toBe(true)
    expect(
      prefersConstrainedMediaNetwork({ connection: { saveData: false, effectiveType: '3g' } } as unknown as Navigator),
    ).toBe(true)
    expect(
      prefersConstrainedMediaNetwork({ connection: { saveData: false, effectiveType: '2g' } } as unknown as Navigator),
    ).toBe(true)
    expect(
      prefersConstrainedMediaNetwork({
        connection: { saveData: false, effectiveType: 'slow-2g' },
      } as unknown as Navigator),
    ).toBe(true)
    expect(
      prefersConstrainedMediaNetwork({ connection: { saveData: false, effectiveType: '4g' } } as unknown as Navigator),
    ).toBe(false)
    expect(prefersConstrainedMediaNetwork({} as unknown as Navigator)).toBe(false)
  })

  it('starts at most four clip downloads at once and then drains the queue', () => {
    const started: number[] = []
    for (let index = 0; index < 6; index += 1) {
      enqueueClipDownload(() => {
        started.push(index)
      })
    }
    expect(started).toEqual([0, 1, 2, 3])
    expect(clipDownloadQueueStateForTests()).toEqual({ activeDownloads: 4, waiting: 2 })
    releaseClipDownload()
    expect(started).toEqual([0, 1, 2, 3, 4])
    releaseClipDownload()
    expect(started).toEqual([0, 1, 2, 3, 4, 5])
    expect(clipDownloadQueueStateForTests()).toEqual({ activeDownloads: 4, waiting: 0 })
    startClipDownloadNow(() => {
      started.push(6)
    })
    expect(started).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(clipDownloadQueueStateForTests().activeDownloads).toBe(5)
  })

  it('lets lazy card photos start early and keeps first-screen cards eager', () => {
    expect(BLUR_UP).toContain('CLIP_PRELOAD_ROOT_MARGIN')
    expect(BLUR_UP).toContain("image.loading = 'eager'")
    expect(SET_CARD).toContain("fetchPriority={eager ? 'high' : 'auto'}")
    expect(SET_CARD).toContain("loading={eager ? 'eager' : 'lazy'}")
  })

  it('keeps clip preload sources free of em dashes', () => {
    expect(CLIP_PRELOAD.includes('\u2014')).toBe(false)
    expect(BLUR_UP.includes('\u2014')).toBe(false)
  })
})
