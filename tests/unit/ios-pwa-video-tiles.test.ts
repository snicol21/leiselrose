import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '../..')
const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const setMedia = readFileSync(path.join(ROOT, 'src/components/SetMedia.tsx'), 'utf8')
const studioSetRow = readFileSync(path.join(ROOT, 'src/components/StudioSetRow.tsx'), 'utf8')
const shareSheet = readFileSync(path.join(ROOT, 'src/components/ShareNailsSheet.tsx'), 'utf8')
const photoViewer = readFileSync(path.join(ROOT, 'src/components/PhotoViewer.tsx'), 'utf8')

function phonePwaBlock(source: string) {
  const start = source.indexOf('@media (max-width: 768px), (display-mode: standalone)')
  expect(start).toBeGreaterThan(-1)
  const next = source.indexOf('\n@media', start + 1)
  return source.slice(start, next === -1 ? undefined : next)
}

describe('iOS PWA video tile paint', () => {
  it('disables the inner-scroll route fade so WebKit does not evict card tiles', () => {
    const block = phonePwaBlock(css)
    expect(block).toContain('.page-enter,\n  .lookbook-photos {\n    animation: none;\n  }')
    expect(block).not.toContain('animation-name: page-enter-fade')
    expect(css).toContain('.page-enter {\n  animation: none;\n  opacity: 1;\n  transform: none;')
    expect(css).not.toContain('@keyframes page-enter {\n  from {\n    opacity: 0;\n    transform: translateY(10px);')
  })

  it('promotes list cards that can hold video thumbs onto their own tiles', () => {
    const block = phonePwaBlock(css)
    expect(block).toContain(
      '.panel.set-row,\n  .timeline-card,\n  .panel.client-card,\n  .favorited-set-card {\n    transform: translate3d(0, 0, 0);\n    backface-visibility: hidden;\n  }',
    )
    expect(block).toContain('.studio-nav {\n    position: fixed;')
    expect(block).toContain('transform: none;')
    expect(block).toContain('.site-header {\n    position: sticky;\n    top: 0;\n    flex-shrink: 0;\n    background: #0b0a0c;\n  }')
    expect(block).toContain('.site-shell > .sticky-save {\n    position: fixed;')
    expect(block).toContain('overflow-y: auto;')
    expect(block).not.toContain('.site-scroll {\n    display: block;\n    flex: 1 1 auto;\n    min-height: 0;\n    overflow-x: hidden;\n    overflow-y: auto;')
    expect(block).not.toContain('overflow: hidden;')
    expect(block).not.toContain('.studio-nav {\n    transform: translate3d')
    expect(block).not.toContain('.site-header {\n    transform: translate3d')
    expect(block).not.toContain('.sticky-save {\n    transform: translate3d')
  })

  it('keeps rounded clipping on studio set thumbs without nested isolation', () => {
    expect(css).toContain('.set-row-media {\n  width: 72px;\n  height: 90px;\n  overflow: hidden;\n  border-radius: 14px;\n}')
    expect(css).toContain('.set-media {\n  position: relative;\n  display: block;\n  width: 100%;\n  min-width: 0;\n  overflow: hidden;\n  isolation: isolate;')
  })

  it('keeps share sheets and photo viewers portaled out of transformed cards', () => {
    expect(studioSetRow).toContain('ShareButton')
    expect(shareSheet).toContain('createPortal')
    expect(photoViewer).toContain('createPortal')
    expect(studioSetRow).not.toContain('position: fixed')
  })

  it('keeps still poster fallbacks on video cards and tiny thumbs', () => {
    expect(setMedia).toContain('videoPosterUrl(media)')
    expect(setMedia).toContain('const poster = video ? videoPosterUrl(media) : null')
    expect(setMedia).toContain('poster={poster || undefined}')
    expect(setMedia).toContain("display === 'thumb'")
    expect(setMedia).not.toContain('\u2014')
    expect(css.includes('\u2014')).toBe(false)
  })
})
