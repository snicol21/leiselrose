import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { resetMediaFileExistsCacheForTests } from '../../src/lib/media-file-exists'
import { omitMissingPhotoRendition } from '../../src/lib/omit-missing-renditions'
import { lookbookLcpImage, lookbookLcpImageUrl, lookbookQueryFromSearchParams } from '../../src/lib/lookbook-lcp'
import type { PublicPhoto } from '../../src/lib/privacy'

const MEDIA_DIR = path.resolve(process.cwd(), 'media')

afterEach(() => {
  resetMediaFileExistsCacheForTests()
})

describe('missing rendition fallback', () => {
  it('keeps a rendition when the file is present and drops it when the file is missing', async () => {
    mkdirSync(MEDIA_DIR, { recursive: true })
    writeFileSync(path.join(MEDIA_DIR, 'clip-rendition.mp4'), 'rendition')
    const present: PublicPhoto = {
      url: '/api/media/file/clip.mov',
      alt: 'Clip',
      mimeType: 'video/quicktime',
      filename: 'clip.mov',
      renditionUrl: '/api/media/file/clip-rendition.mp4',
      renditionFilename: 'clip-rendition.mp4',
    }
    const missing: PublicPhoto = {
      ...present,
      renditionUrl: '/api/media/file/IMG_0729-rendition.mp4',
      renditionFilename: 'IMG_0729-rendition.mp4',
    }
    await expect(omitMissingPhotoRendition(present)).resolves.toMatchObject({
      renditionUrl: '/api/media/file/clip-rendition.mp4',
    })
    await expect(omitMissingPhotoRendition(missing)).resolves.toMatchObject({
      url: '/api/media/file/clip.mov',
      renditionUrl: null,
      renditionFilename: null,
    })
  })
})

describe('lookbook LCP helpers', () => {
  it('picks the first card poster or photo for preload', () => {
    expect(
      lookbookLcpImageUrl([
        {
          id: '177',
          title: 'Set',
          shape: 'Almond',
          length: 'Medium',
          technique: 'Gel-X',
          colorTags: [],
          vibeTags: [],
          tags: [],
          completedAt: '2026-12-01T00:00:00.000Z',
          leiselsPick: false,
          photos: [
            {
              url: '/api/media/file/IMG_0729.mov',
              alt: 'Clip',
              mimeType: 'video/quicktime',
              filename: 'IMG_0729.mov',
              cardUrl: '/api/media/file/IMG_0729-poster-900x1200.jpg',
              thumbUrl: '/api/media/file/IMG_0729-poster-480x640.jpg',
            },
          ],
        },
      ]),
    ).toBe('/api/media/file/IMG_0729-poster-900x1200.jpg')
    expect(
      lookbookLcpImage([
        {
          id: '177',
          title: 'Set',
          shape: 'Almond',
          length: 'Medium',
          technique: 'Gel-X',
          colorTags: [],
          vibeTags: [],
          tags: [],
          completedAt: '2026-12-01T00:00:00.000Z',
          leiselsPick: false,
          photos: [
            {
              url: '/api/media/file/IMG_0729.mov',
              alt: 'Clip',
              mimeType: 'video/quicktime',
              filename: 'IMG_0729.mov',
              cardUrl: '/api/media/file/IMG_0729-poster-900x1200.jpg',
              thumbUrl: '/api/media/file/IMG_0729-poster-480x640.jpg',
            },
          ],
        },
      ]),
    ).toEqual({
      mobileUrl: '/api/media/file/IMG_0729-poster-480x640.jpg',
      desktopUrl: '/api/media/file/IMG_0729-poster-900x1200.jpg',
    })
  })

  it('serializes page search params for the lookbook browser', () => {
    expect(lookbookQueryFromSearchParams({ q: 'chrome', sort: 'loved', empty: '' })).toBe('q=chrome&sort=loved')
  })
})
