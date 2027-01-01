import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  FIXED_CHROME_SELECTOR,
  fieldRaisesKeyboard,
  keyboardInsetPx,
  recommitFixedChrome,
  shouldHealStuckViewport,
  shouldIgnoreViewportChromeSync,
  visualViewportOffsetTop,
} from '../../src/lib/fixed-chrome'

type FakeChromeNode = {
  classList: { contains: (name: string) => boolean }
  style: { transform: string }
  getBoundingClientRect: () => { width: number; height: number }
}

function fakeNode(className: string): FakeChromeNode {
  return {
    classList: {
      contains: (name: string) => className.split(/\s+/).includes(name),
    },
    style: { transform: '' },
    getBoundingClientRect: () => ({ width: 1, height: 1 }),
  }
}

function fakeRoot(nodes: FakeChromeNode[]): ParentNode {
  return {
    querySelectorAll: () => nodes,
  } as unknown as ParentNode
}

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal('window', {
    matchMedia: (query: string) => ({
      matches: matches && query.includes('max-width: 768px'),
      media: query,
    }),
  })
}

describe('fixed chrome recommit', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('returns zero when there is no document root', () => {
    expect(recommitFixedChrome(null)).toBe(0)
    expect(FIXED_CHROME_SELECTOR).toContain('.studio-nav')
    expect(FIXED_CHROME_SELECTOR).toContain('.back-to-top')
    expect(FIXED_CHROME_SELECTOR).toContain('.floating-back')
  })

  it('keeps studio nav untransformed on the phone and PWA shell', () => {
    stubMatchMedia(true)
    const studioNav = fakeNode('studio-nav')
    const backToTop = fakeNode('back-to-top')
    expect(recommitFixedChrome(fakeRoot([studioNav, backToTop]))).toBe(2)
    expect(studioNav.style.transform).toBe('none')
    expect(backToTop.style.transform).toBe('none')
  })

  it('still recommits a GPU transform on studio nav outside the phone shell', () => {
    stubMatchMedia(false)
    const studioNav = fakeNode('studio-nav')
    const backToTop = fakeNode('back-to-top')
    expect(recommitFixedChrome(fakeRoot([studioNav, backToTop]))).toBe(2)
    expect(studioNav.style.transform).toBe('translate3d(0, 0, 0)')
    expect(backToTop.style.transform).toBe('none')
  })
})

describe('iOS keyboard viewport restore', () => {
  it('treats text fields and selects as keyboard or picker fields', () => {
    expect(fieldRaisesKeyboard({ tagName: 'INPUT', type: 'text' } as unknown as EventTarget)).toBe(true)
    expect(fieldRaisesKeyboard({ tagName: 'SELECT' } as unknown as EventTarget)).toBe(true)
    expect(fieldRaisesKeyboard({ tagName: 'INPUT', type: 'checkbox' } as unknown as EventTarget)).toBe(
      false,
    )
    expect(fieldRaisesKeyboard(null)).toBe(false)
  })

  it('heals only after the keyboard field blurs and the layout stays short', () => {
    expect(shouldHealStuckViewport(844, 844, false, true)).toBe(false)
    expect(shouldHealStuckViewport(844, 800, false, true)).toBe(true)
    expect(shouldHealStuckViewport(844, 460, true, true)).toBe(false)
    expect(shouldHealStuckViewport(844, 820, false, true)).toBe(false)
    expect(shouldHealStuckViewport(844, 760, false, false)).toBe(false)
    expect(shouldHealStuckViewport(844, 460, false, false)).toBe(true)
  })

  it('reads a stuck visual viewport offset', () => {
    expect(visualViewportOffsetTop(null)).toBe(0)
    expect(
      visualViewportOffsetTop({
        visualViewport: { offsetTop: 24 },
      } as unknown as Window),
    ).toBe(24)
  })

  it('clamps a negative rubber-band offset to zero', () => {
    expect(
      visualViewportOffsetTop({
        visualViewport: { offsetTop: -48 },
      } as unknown as Window),
    ).toBe(0)
  })

  it('ignores viewport chrome sync when no field is focused and the inset is small', () => {
    expect(keyboardInsetPx(844, 780, 780)).toBe(64)
    expect(shouldIgnoreViewportChromeSync(false, false, 64)).toBe(true)
    expect(shouldIgnoreViewportChromeSync(false, false, 40)).toBe(true)
    expect(shouldIgnoreViewportChromeSync(true, false, 300)).toBe(false)
    expect(shouldIgnoreViewportChromeSync(false, true, 0)).toBe(false)
    expect(shouldIgnoreViewportChromeSync(false, false, 120)).toBe(false)
  })
})
