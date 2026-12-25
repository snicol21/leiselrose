import { describe, expect, it } from 'vitest'
import { BACK_TO_TOP_THRESHOLD, prefersReducedMotion, shouldShowBackToTop } from '../../src/lib/back-to-top'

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
})
