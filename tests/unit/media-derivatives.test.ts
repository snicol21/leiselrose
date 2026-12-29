import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  clearedMediaDerivativeFields,
  mediaFileWasReplaced,
  mediaNeedsDerivativeWork,
  shouldSkipMediaDerivativeHooks,
} from '../../src/lib/media-derivatives'
import { MEDIA_PLACEHOLDER_CONTEXT_KEY } from '../../src/lib/media-placeholder'
import { MEDIA_RENDITION_CONTEXT_KEY } from '../../src/lib/video-rendition'
import type { Media } from '../../src/payload-types'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

describe('media derivative upload hooks', () => {
  it('treats a new file, size, mime, or upload as a replacement', () => {
    const original = { filename: 'clip.mov', filesize: 100, mimeType: 'video/quicktime' }
    expect(mediaFileWasReplaced(original, original)).toBe(false)
    expect(mediaFileWasReplaced(original, { ...original, filename: 'clip-2.mov' })).toBe(true)
    expect(mediaFileWasReplaced(original, { ...original, filesize: 200 })).toBe(true)
    expect(mediaFileWasReplaced(original, original, { hasUpload: true })).toBe(true)
  })

  it('clears stale poster, placeholder, and rendition fields after a replacement', () => {
    expect(clearedMediaDerivativeFields({ mimeType: 'video/mp4', filename: 'clip.mp4' })).toEqual({
      blurDataURL: null,
      dominantColor: null,
      renditionUrl: null,
      renditionFilename: null,
      renditionFilesize: null,
      renditionWidth: null,
      renditionHeight: null,
      renditionSkipped: false,
      sizes: { card: null, thumb: null },
    })
    expect(clearedMediaDerivativeFields({ mimeType: 'image/jpeg', filename: 'set.jpg' }).sizes).toBeUndefined()
  })

  it('skips nested derivative writes so poster and rendition saves cannot recurse', () => {
    expect(shouldSkipMediaDerivativeHooks({ [MEDIA_PLACEHOLDER_CONTEXT_KEY]: true })).toBe(true)
    expect(shouldSkipMediaDerivativeHooks({ [MEDIA_RENDITION_CONTEXT_KEY]: true })).toBe(true)
    expect(shouldSkipMediaDerivativeHooks({})).toBe(false)
  })

  it('asks for derivative work when a photo or clip is missing a placeholder or rendition', () => {
    const photo = {
      id: 1,
      alt: 'Set',
      mimeType: 'image/jpeg',
      filename: 'set.jpg',
      blurDataURL: null,
      dominantColor: null,
      updatedAt: '',
      createdAt: '',
    } as Media
    expect(mediaNeedsDerivativeWork(photo)).toBe(true)
    expect(
      mediaNeedsDerivativeWork({
        ...photo,
        mimeType: 'video/mp4',
        filename: 'clip.mp4',
        blurDataURL: 'data:image/webp;base64,abc',
        dominantColor: '#F4B2A1',
      }),
    ).toBe(true)
  })

  it('wires every media save through the shared derivative helper', () => {
    const media = read('src/collections/Media.ts')
    expect(media).toContain('beforeChange')
    expect(media).toContain('afterChange')
    expect(media).toContain('ensureMediaDerivatives')
    expect(media).toContain('mediaFileWasReplaced')
    expect(media).toContain('clearedMediaDerivativeFields')
    expect(media).toContain('MEDIA_FILE_REPLACED_CONTEXT_KEY')
  })

  it('creates Payload media from Studio Add set, Edit set, and direct Blob uploads', () => {
    expect(read('src/app/(frontend)/api/studio/sets/route.ts')).toContain('createStudioMediaFromUpload')
    expect(read('src/app/(frontend)/api/studio/sets/route.ts')).toContain('createStudioMediaFromDirectUpload')
    expect(read('src/app/(frontend)/api/studio/sets/[id]/photos/route.ts')).toContain('createStudioMediaFromUpload')
    expect(read('src/app/(frontend)/api/studio/sets/[id]/photos/route.ts')).toContain('createStudioMediaFromDirectUpload')
    expect(read('src/lib/studio-media-upload.ts')).toContain("collection: 'media'")
    expect(read('src/lib/studio-media-upload.ts')).toContain('payload.create')
    expect(read('src/app/(frontend)/api/studio/sets/[id]/photos/[photoId]/route.ts')).toContain("collection: 'media'")
    expect(read('src/components/LogSetForm.tsx')).toContain('/api/studio/sets')
    expect(read('src/components/EditSetForm.tsx')).toContain('/photos')
    expect(read('src/components/PhotoFramingModal.tsx')).toContain('focalX')
  })
})

describe('ensureMediaDerivatives orchestration', () => {
  it('rebuilds placeholders and renditions after a forced replacement', async () => {
    const ensureMediaPlaceholder = vi.fn(async (_payload, media) => ({
      media: { ...media, blurDataURL: 'data:image/webp;base64,abc', dominantColor: '#F4B2A1' },
      skipped: false,
      posterGenerated: true,
      placeholderGenerated: true,
    }))
    const ensureMediaRendition = vi.fn(async (_payload, media) => ({
      media: { ...media, renditionUrl: '/api/media/file/clip-rendition.mp4' },
      skipped: false,
      generated: true,
      keptOriginal: false,
    }))

    vi.resetModules()
    vi.doMock('../../src/lib/ensure-media-placeholder', () => ({
      ensureMediaPlaceholder,
      mediaNeedsPlaceholderWork: () => true,
    }))
    vi.doMock('../../src/lib/ensure-media-rendition', () => ({
      ensureMediaRendition,
      mediaNeedsRenditionWork: () => true,
    }))

    const { ensureMediaDerivatives } = await import('../../src/lib/media-derivatives')
    const payload = { logger: { warn: vi.fn() } }
    const media = { id: 9, alt: 'Clip', mimeType: 'video/mp4', filename: 'clip.mp4' }
    const result = await ensureMediaDerivatives(payload as never, media as never, { force: true })
    expect(ensureMediaPlaceholder).toHaveBeenCalledWith(payload, media, { force: true, req: undefined })
    expect(ensureMediaRendition).toHaveBeenCalled()
    expect(result.renditionUrl).toBe('/api/media/file/clip-rendition.mp4')
    vi.doUnmock('../../src/lib/ensure-media-placeholder')
    vi.doUnmock('../../src/lib/ensure-media-rendition')
    vi.resetModules()
  })
})
