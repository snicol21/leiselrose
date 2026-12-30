import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')

function read(rel: string) {
  return readFileSync(path.join(ROOT, rel), 'utf8')
}

const GLOBALS = read('src/app/(frontend)/globals.css')
const STUDIO_TRACK = read('src/app/(frontend)/studio-track-c.css')
const PUBLIC_UX = read('src/components/public-ux.css')
const PHOTO_VIEWER = read('src/components/PhotoViewer.tsx')
const HOME = read('src/app/(frontend)/(home)/page.tsx')
const FAVORITES = read('src/components/FavoritedSetsStrip.tsx')
const PICK_STRIP = read('src/components/PickStrip.tsx')
const LOOKBOOK_PHOTOS = read('src/components/LookbookPhotos.tsx')
const CLIENTS = read('src/components/ClientsManager.tsx')

describe('horizontal set rail momentum', () => {
  it('lets multi-card set rails glide with native touch scrolling', () => {
    expect(GLOBALS).toContain('.pick-strip,\n.history-thumbs,\n.client-set-thumbs {')
    expect(GLOBALS).toContain('-webkit-overflow-scrolling: touch;')
    expect(GLOBALS).toContain('overscroll-behavior-x: contain;')
    expect(GLOBALS).toContain('touch-action: pan-x pan-y;')
    expect(GLOBALS).toContain('scroll-behavior: auto;')
    expect(GLOBALS).not.toContain('scroll-snap-type: x mandatory')
    expect(GLOBALS).not.toContain('scroll-snap-stop: always')
    expect(GLOBALS).not.toContain('touch-action: pan-x;')
    expect(STUDIO_TRACK).toContain('.client-set-thumbs {')
    expect(STUDIO_TRACK).not.toContain('-webkit-overflow-scrolling: touch')
    expect(PUBLIC_UX).toContain('.lookbook-active-filters {')
    expect(PUBLIC_UX).toContain('touch-action: pan-x pan-y;')
    expect(PUBLIC_UX).toContain('overscroll-behavior-x: contain;')
  })

  it('keeps the audited set rails on native overflow instead of custom drag handlers', () => {
    expect(HOME.match(/<PickStrip>/g)?.length).toBe(3)
    expect(PICK_STRIP).toContain("size === 'compact' ? 'pick-strip pick-strip-compact' : 'pick-strip'")
    expect(FAVORITES).toContain('<PickStrip size="compact">')
    expect(FAVORITES).toContain('<SetCard')
    expect(FAVORITES).toContain('size="compact"')
    expect(HOME).not.toContain('size="compact"')
    expect(FAVORITES).not.toContain('favorited-sets-strip')
    expect(FAVORITES).not.toContain('favorited-set-card')
    expect(LOOKBOOK_PHOTOS).toContain("'history-thumbs card-media'")
    expect(CLIENTS).toContain('className="client-set-thumbs"')
    expect(HOME).not.toContain('onTouchMove')
    expect(FAVORITES).not.toContain('onTouchMove')
    expect(LOOKBOOK_PHOTOS).not.toContain('onTouchMove')
    expect(CLIENTS).not.toContain('onPointerMove')
  })

  it('keeps the photo viewer as a one-photo swipe gallery', () => {
    expect(GLOBALS).toContain('.photo-viewer {\n  position: fixed;')
    expect(GLOBALS).toMatch(/\.photo-viewer \{[\s\S]*?touch-action: none;/)
    expect(GLOBALS).toMatch(/\.photo-viewer-stage \{[\s\S]*?touch-action: none;/)
    expect(PHOTO_VIEWER).toContain('Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy)')
    expect(PHOTO_VIEWER).toContain('changePhoto(dx < 0 ? (index + 1) % photos.length')
  })
})
