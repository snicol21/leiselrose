import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  CHROME_PIN_VERIFY_PX,
  CHROME_UNPIN_GAP_PX,
  FIXED_CHROME_SELECTOR,
  SCROLL_IDLE_MS,
  chromePinnedWithin,
  fieldRaisesKeyboard,
  keyboardInsetPx,
  recommitFixedChrome,
  shouldHealIdleUnpinnedChrome,
  shouldHealStuckViewport,
  shouldIgnoreViewportChromeSync,
  shouldRunIdleUnpinnedCheck,
  visualViewportOffsetTop,
} from '../../src/lib/fixed-chrome'

const ROOT = path.resolve(__dirname, '../..')
const FIXED_CHROME_SYNC = readFileSync(path.join(ROOT, 'src/components/FixedChromeSync.tsx'), 'utf8')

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

describe('idle unpinned chrome heal triggers', () => {
  it('runs the idle check only when no field is focused and the gesture is idle', () => {
    expect(shouldRunIdleUnpinnedCheck(false, false, false)).toBe(true)
    expect(shouldRunIdleUnpinnedCheck(true, false, false)).toBe(false)
    expect(shouldRunIdleUnpinnedCheck(false, true, false)).toBe(false)
    expect(shouldRunIdleUnpinnedCheck(false, false, true)).toBe(false)
    expect(shouldRunIdleUnpinnedCheck(false, true, true)).toBe(false)
  })

  it('heals only when chrome is unpinned and no keyboard field is focused', () => {
    expect(shouldHealIdleUnpinnedChrome(false, true)).toBe(true)
    expect(shouldHealIdleUnpinnedChrome(false, false)).toBe(false)
    expect(shouldHealIdleUnpinnedChrome(true, true)).toBe(false)
    expect(shouldHealIdleUnpinnedChrome(true, false)).toBe(false)
  })

  it('treats chrome as pinned within 2px and unpinned past the existing gap', () => {
    expect(CHROME_UNPIN_GAP_PX).toBe(8)
    expect(CHROME_PIN_VERIFY_PX).toBe(2)
    expect(SCROLL_IDLE_MS).toBe(120)
    expect(chromePinnedWithin(844, 844)).toBe(true)
    expect(chromePinnedWithin(844, 842)).toBe(true)
    expect(chromePinnedWithin(844, 841)).toBe(false)
    expect(844 - 836 > CHROME_UNPIN_GAP_PX).toBe(false)
    expect(844 - 835 > CHROME_UNPIN_GAP_PX).toBe(true)
  })

  it('keeps idle listeners passive and skips layout reads inside the scroll handler', () => {
    expect(FIXED_CHROME_SYNC).toContain("window.addEventListener('scroll', onWindowScroll, PASSIVE_LISTENER)")
    expect(FIXED_CHROME_SYNC).toContain("window.addEventListener('scrollend', onScrollEnd, PASSIVE_LISTENER)")
    expect(FIXED_CHROME_SYNC).toContain("window.addEventListener('touchend', onTouchEnd, PASSIVE_LISTENER)")
    expect(FIXED_CHROME_SYNC).toContain(
      "window.visualViewport?.addEventListener('scroll', onVisualViewportIdle, PASSIVE_LISTENER)",
    )
    expect(FIXED_CHROME_SYNC).toContain(
      "window.visualViewport?.addEventListener('resize', onVisualViewportIdle, PASSIVE_LISTENER)",
    )
    expect(FIXED_CHROME_SYNC).toContain('const PASSIVE_LISTENER = { passive: true } as const')
    const scrollHandler = FIXED_CHROME_SYNC.slice(
      FIXED_CHROME_SYNC.indexOf('const onWindowScroll'),
      FIXED_CHROME_SYNC.indexOf('const onScrollEnd'),
    )
    expect(scrollHandler).toContain('scrollActive = true')
    expect(scrollHandler).toContain('scheduleIdleUnpinnedCheck()')
    expect(scrollHandler).not.toContain('getBoundingClientRect')
    expect(scrollHandler).not.toContain('chromeLooksUnpinned')
    expect(scrollHandler).not.toContain('healIdleUnpinnedChrome')
    expect(FIXED_CHROME_SYNC).toContain('shouldIgnoreViewportChromeSync(fieldFocused, keyboardSession, currentInset())')
    expect(FIXED_CHROME_SYNC).toContain('syncFixedChrome(document, maxHeight, keyboardSession && !fieldFocused)')
  })
})
