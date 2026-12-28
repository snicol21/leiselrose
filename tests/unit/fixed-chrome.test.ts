import { afterEach, describe, expect, it, vi } from 'vitest'
import { FIXED_CHROME_SELECTOR, recommitFixedChrome } from '../../src/lib/fixed-chrome'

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
    expect(backToTop.style.transform).toBe('translate3d(0, 0, 0)')
  })

  it('still recommits a GPU transform on studio nav outside the phone shell', () => {
    stubMatchMedia(false)
    const studioNav = fakeNode('studio-nav')
    const backToTop = fakeNode('back-to-top')
    expect(recommitFixedChrome(fakeRoot([studioNav, backToTop]))).toBe(2)
    expect(studioNav.style.transform).toBe('translate3d(0, 0, 0)')
    expect(backToTop.style.transform).toBe('translate3d(0, 0, 0)')
  })
})
