import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { mediaNeedsRenditionRepair, mediaNeedsRenditionWork, mediaRenditionFileMissing } from '../../src/lib/ensure-media-rendition'
import type { Media } from '../../src/payload-types'

const MEDIA_DIR = path.resolve(process.cwd(), 'media')

const clip = {
  id: 530,
  alt: 'Clip',
  mimeType: 'video/quicktime',
  filename: 'IMG_0729.mov',
  url: '/api/media/file/IMG_0729.mov',
  renditionUrl: '/api/media/file/IMG_0729-rendition.mp4',
  renditionFilename: 'IMG_0729-rendition.mp4',
  updatedAt: '',
  createdAt: '',
} as Media

describe('missing rendition repair', () => {
  it('treats a recorded rendition as unfinished when the stored file is gone', async () => {
    expect(mediaNeedsRenditionWork(clip)).toBe(false)
    await expect(mediaRenditionFileMissing(clip)).resolves.toBe(true)
    await expect(mediaNeedsRenditionRepair(clip)).resolves.toBe(true)
  })

  it('leaves a recorded rendition alone when the stored file is present', async () => {
    mkdirSync(MEDIA_DIR, { recursive: true })
    writeFileSync(path.join(MEDIA_DIR, 'present-rendition.mp4'), 'rendition-bytes')
    const present = {
      ...clip,
      renditionUrl: '/api/media/file/present-rendition.mp4',
      renditionFilename: 'present-rendition.mp4',
    }
    await expect(mediaRenditionFileMissing(present)).resolves.toBe(false)
    await expect(mediaNeedsRenditionRepair(present)).resolves.toBe(false)
  })
})
