import { describe, expect, it, vi } from 'vitest'
import { SCROLL_ROOT_SELECTOR, getScrollTop, scrollActiveRootTo } from '../../src/lib/scroll-root'

describe('scroll root', () => {
  it('exposes a stable selector for the shared page column', () => {
    expect(SCROLL_ROOT_SELECTOR).toBe('[data-scroll-root]')
  })

  it('reads and writes native document scroll', () => {
    const scrollTo = vi.fn()
    vi.stubGlobal('window', { scrollY: 320, scrollTo })
    vi.stubGlobal('document', { documentElement: { scrollTop: 320 }, body: { scrollTop: 0 } })

    expect(getScrollTop()).toBe(320)
    scrollActiveRootTo(0, 'auto')
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' })
    vi.unstubAllGlobals()
  })
})
