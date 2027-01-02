import { describe, expect, it, vi } from 'vitest'
import { SCROLL_ROOT_SELECTOR, getScrollTop, scrollActiveRootTo } from '../../src/lib/scroll-root'

describe('scroll root', () => {
  it('exposes a stable selector for the shared page column', () => {
    expect(SCROLL_ROOT_SELECTOR).toBe('[data-scroll-root]')
  })

  it('reads and writes native document scroll', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('window', { scrollY: 320, scrollTo })
    vi.stubGlobal('document', {
      documentElement: { scrollTop: 320, classList: { contains: () => false } },
      body: { scrollTop: 0 },
      querySelector: () => null,
    })

    expect(getScrollTop()).toBe(320)
    scrollActiveRootTo(0, 'auto')
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' })
    vi.unstubAllGlobals()
  })

  it('reads and writes the Studio container scroller', () => {
    const rootScrollTo = vi.fn()
    const root = { scrollTop: 180, scrollTo: rootScrollTo }
    vi.stubGlobal('window', { scrollY: 0, scrollTo: vi.fn() })
    vi.stubGlobal('document', {
      documentElement: { classList: { contains: (name: string) => name === 'studio-app-shell' } },
      body: { scrollTop: 0 },
      querySelector: (selector: string) => (selector === '[data-scroll-root]' ? root : null),
    })

    expect(getScrollTop()).toBe(180)
    scrollActiveRootTo(0, 'smooth')
    expect(rootScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'smooth' })
    vi.unstubAllGlobals()
  })
})
