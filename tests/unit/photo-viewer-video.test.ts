import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const PHOTO_VIEWER = readFileSync(path.join(ROOT, 'src/components/PhotoViewer.tsx'), 'utf8')
const MEDIA_ROUTE = readFileSync(path.join(ROOT, 'src/app/(frontend)/api/media/file/[filename]/route.ts'), 'utf8')
const SET_CARD = readFileSync(path.join(ROOT, 'src/components/SetCard.tsx'), 'utf8')
const LOOKBOOK_PHOTOS = readFileSync(path.join(ROOT, 'src/components/LookbookPhotos.tsx'), 'utf8')
const CLIENTS_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/clients/(index)/page.tsx'), 'utf8')

describe('PhotoViewer clip playback', () => {
  it('paints and plays clips immediately with muted inline preview sources', () => {
    expect(PHOTO_VIEWER).toContain("from '@/lib/media'")
    expect(PHOTO_VIEWER).toContain('videoPreviewSrc')
    expect(PHOTO_VIEWER).toContain('src={videoPreviewSrc(item.url)}')
    expect(PHOTO_VIEWER).not.toContain('renditionUrl')
    expect(PHOTO_VIEWER).toContain('poster={videoPosterUrl(item) || undefined}')
    expect(PHOTO_VIEWER).toContain('autoPlay={active}')
    expect(PHOTO_VIEWER).toContain('controls={active}')
    expect(PHOTO_VIEWER).toContain('muted')
    expect(PHOTO_VIEWER).toContain('loop')
    expect(PHOTO_VIEWER).toContain('playsInline')
    expect(PHOTO_VIEWER).toContain('video.defaultMuted = true')
    expect(PHOTO_VIEWER).toContain('video.muted = true')
    expect(PHOTO_VIEWER).toContain('void node.play().catch(() => undefined)')
    expect(PHOTO_VIEWER).not.toContain('\u2014')
  })
})

describe('media file route and poster cards', () => {
  it('serves media files through a Range-aware route with HEAD support', () => {
    expect(MEDIA_ROUTE).toContain('serveMediaFile')
    expect(MEDIA_ROUTE).toContain('export async function GET')
    expect(MEDIA_ROUTE).toContain('export async function HEAD')
    expect(MEDIA_ROUTE).not.toContain('\u2014')
  })

  it('keeps card, lookbook, and studio client thumbs on SetMedia with poster fallbacks', () => {
    expect(SET_CARD).toContain('<SetMedia')
    expect(SET_CARD).toContain('display="card"')
    expect(LOOKBOOK_PHOTOS).toContain('<SetMedia')
    expect(LOOKBOOK_PHOTOS).toContain('playback="auto"')
    expect(CLIENTS_PAGE).toContain('videoPosterUrl(photo)')
  })
})
