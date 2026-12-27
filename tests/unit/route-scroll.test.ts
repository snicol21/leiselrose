import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  normalizeRouteHash,
  resetScrollToTop,
  shouldResetScrollOnRouteChange,
} from '../../src/lib/route-scroll'

describe('route change scroll reset', () => {
  it('resets when the pathname changes to a different route', () => {
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: '/lookbook',
        nextPathname: '/lookbook/12',
      }),
    ).toBe(true)
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: '/',
        nextPathname: '/my-nails',
        hash: '',
      }),
    ).toBe(true)
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: '/studio/sets',
        nextPathname: '/studio/clients',
        hash: '#',
      }),
    ).toBe(true)
  })

  it('does not force-scroll on the first mount or a same-pathname query change', () => {
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: null,
        nextPathname: '/lookbook',
      }),
    ).toBe(false)
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: '/lookbook',
        nextPathname: '/lookbook',
      }),
    ).toBe(false)
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: '/lookbook',
        nextPathname: '/lookbook',
        hash: '',
      }),
    ).toBe(false)
  })

  it('respects an explicit hash target on the new URL', () => {
    expect(normalizeRouteHash('#main')).toBe('main')
    expect(normalizeRouteHash('lookbook')).toBe('lookbook')
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: '/',
        nextPathname: '/lookbook',
        hash: '#filters',
      }),
    ).toBe(false)
    expect(
      shouldResetScrollOnRouteChange({
        previousPathname: '/lookbook',
        nextPathname: '/',
        hash: '#main',
      }),
    ).toBe(false)
  })
})

describe('resetScrollToTop', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('scrolls the window and the mobile scroll root to the top instantly', () => {
    const windowScrollTo = vi.fn()
    const rootScrollTo = vi.fn()
    const root = {
      scrollTo: rootScrollTo,
      scrollTop: 480,
      scrollLeft: 12,
    }
    const html = { scrollTo: vi.fn(), scrollTop: 320, scrollLeft: 0 }
    const body = { scrollTo: vi.fn(), scrollTop: 320, scrollLeft: 0 }
    const fakeWindow = {
      scrollTo: windowScrollTo,
      scrollY: 320,
      scrollX: 0,
    }

    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', {
      documentElement: html,
      body,
      scrollingElement: html,
      querySelector: (selector: string) => (selector === '[data-scroll-root]' ? root : null),
    })

    resetScrollToTop()

    expect(windowScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
    expect(rootScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
    expect(root.scrollTop).toBe(0)
    expect(root.scrollLeft).toBe(0)
    expect(html.scrollTop).toBe(0)
    expect(body.scrollTop).toBe(0)
  })

  it('falls back when instant scrollTo is unavailable', () => {
    const windowScrollTo = vi.fn((options?: ScrollToOptions | number) => {
      if (typeof options === 'object') {
        throw new TypeError('instant scroll is not supported')
      }
    })
    const html = { scrollTop: 200, scrollLeft: 8 }
    const body = { scrollTop: 200, scrollLeft: 8 }
    const fakeWindow = {
      scrollTo: windowScrollTo,
      scrollY: 200,
      scrollX: 8,
    }

    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', {
      documentElement: html,
      body,
      scrollingElement: html,
      querySelector: () => null,
    })

    resetScrollToTop()

    expect(windowScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' })
    expect(windowScrollTo).toHaveBeenCalledWith(0, 0)
    expect(html.scrollTop).toBe(0)
    expect(body.scrollTop).toBe(0)
  })
})
