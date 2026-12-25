import { describe, expect, it } from 'vitest'
import { FIXED_CHROME_SELECTOR, recommitFixedChrome } from '../../src/lib/fixed-chrome'

describe('fixed chrome recommit', () => {
  it('returns zero when there is no document root', () => {
    expect(recommitFixedChrome(null)).toBe(0)
    expect(FIXED_CHROME_SELECTOR).toContain('.studio-nav')
    expect(FIXED_CHROME_SELECTOR).toContain('.back-to-top')
    expect(FIXED_CHROME_SELECTOR).toContain('.floating-back')
  })
})
