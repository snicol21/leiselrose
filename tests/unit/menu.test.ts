import { describe, expect, it } from 'vitest'
import { MENU_SCROLL_CLOSE_DELTA, shouldCloseMenuOnScroll } from '../../src/lib/menu'

describe('mobile menu auto-collapse', () => {
  it('closes after the page scrolls more than the threshold', () => {
    expect(shouldCloseMenuOnScroll(40, 40)).toBe(false)
    expect(shouldCloseMenuOnScroll(40, 40 + MENU_SCROLL_CLOSE_DELTA)).toBe(false)
    expect(shouldCloseMenuOnScroll(40, 40 + MENU_SCROLL_CLOSE_DELTA + 1)).toBe(true)
    expect(shouldCloseMenuOnScroll(80, 80 - MENU_SCROLL_CLOSE_DELTA - 1)).toBe(true)
  })
})
