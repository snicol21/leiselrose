import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { BACK_TO_TOP_THRESHOLD, prefersReducedMotion, shouldShowBackToTop } from '../../src/lib/back-to-top'

const ROOT = path.resolve(__dirname, '../..')
const BACK_TO_TOP = readFileSync(path.join(ROOT, 'src/components/BackToTop.tsx'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

describe('back to top visibility', () => {
  it('stays hidden until the page is scrolled past the threshold', () => {
    expect(shouldShowBackToTop(0)).toBe(false)
    expect(shouldShowBackToTop(BACK_TO_TOP_THRESHOLD)).toBe(false)
    expect(shouldShowBackToTop(BACK_TO_TOP_THRESHOLD + 1)).toBe(true)
  })

  it('treats reduced-motion media as an instant scroll preference', () => {
    expect(prefersReducedMotion({ matches: true })).toBe(true)
    expect(prefersReducedMotion({ matches: false })).toBe(false)
    expect(prefersReducedMotion(null)).toBe(false)
  })

  it('pins the control to the document body without a transform containing block', () => {
    expect(BACK_TO_TOP).toContain('createPortal')
    expect(BACK_TO_TOP).toContain('document.body')
    expect(GLOBALS).toContain('.back-to-top,\n.floating-back {\n  position: fixed;')
    expect(GLOBALS).toContain('  transform: none;')
    expect(GLOBALS).not.toContain('transform: translate3d(0, 10px, 0);')
    expect(GLOBALS).toContain('min-height: 100lvh;')
  })
})
