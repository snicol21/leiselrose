import { describe, expect, it } from 'vitest'
import {
  MENU_SCROLL_CLOSE_DELTA,
  overlayPathAfterNavigation,
  shouldCloseMenuOnScroll,
} from '../../src/lib/menu'

describe('mobile menu auto-collapse', () => {
  it('closes after the page scrolls more than the threshold', () => {
    expect(shouldCloseMenuOnScroll(40, 40)).toBe(false)
    expect(shouldCloseMenuOnScroll(40, 40 + MENU_SCROLL_CLOSE_DELTA)).toBe(false)
    expect(shouldCloseMenuOnScroll(40, 40 + MENU_SCROLL_CLOSE_DELTA + 1)).toBe(true)
    expect(shouldCloseMenuOnScroll(80, 80 - MENU_SCROLL_CLOSE_DELTA - 1)).toBe(true)
  })
})

describe('path-keyed overlay reset', () => {
  it('clears a stored overlay route after navigation so a later return stays closed', () => {
    expect(overlayPathAfterNavigation('/lookbook', '/lookbook')).toBe('/lookbook')
    expect(overlayPathAfterNavigation('/lookbook', '/my-nails')).toBeNull()
    expect(overlayPathAfterNavigation(null, '/lookbook')).toBeNull()
  })
})
