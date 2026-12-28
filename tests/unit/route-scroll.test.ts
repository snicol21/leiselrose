import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clampScrollTop,
  clearRouteScrollMemory,
  isRouteScrollPending,
  normalizeRouteHash,
  readRouteScroll,
  rememberRouteScroll,
  resetScrollToTop,
  restoreRouteScroll,
  routeScrollKey,
  shouldResetScrollOnRouteChange,
} from '../../src/lib/route-scroll'

const ROOT = path.resolve(__dirname, '../..')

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

  it('scrolls the window and document to the top instantly', () => {
    const windowScrollTo = vi.fn()
    const html = { scrollTo: vi.fn(), scrollTop: 320, scrollLeft: 0 }
    const body = { scrollTo: vi.fn(), scrollTop: 320, scrollLeft: 0 }
    const fakeWindow = {
      scrollTo: windowScrollTo,
      scrollY: 320,
      scrollX: 0,
      innerHeight: 640,
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        callback(0)
        return 1
      },
      cancelAnimationFrame: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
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
    expect(html.scrollTop).toBe(0)
    expect(body.scrollTop).toBe(0)
  })

  it('calls element scrollTo with the element as this', () => {
    const html = {
      scrollTop: 320,
      scrollLeft: 0,
      scrollTo(this: unknown, options?: ScrollToOptions | number) {
        if (this !== html) {
          throw new TypeError("Failed to execute 'scrollTo' on 'Element': Illegal invocation")
        }
        if (typeof options === 'object' && options) html.scrollTop = options.top ?? html.scrollTop
      },
    }
    const body = {
      scrollTop: 320,
      scrollLeft: 0,
      scrollTo(this: unknown, options?: ScrollToOptions | number) {
        if (this !== body) {
          throw new TypeError("Failed to execute 'scrollTo' on 'Element': Illegal invocation")
        }
        if (typeof options === 'object' && options) body.scrollTop = options.top ?? body.scrollTop
      },
    }
    const fakeWindow = {
      scrollTo: vi.fn(),
      scrollY: 320,
      scrollX: 0,
      innerHeight: 640,
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        callback(0)
        return 1
      },
      cancelAnimationFrame: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }

    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', {
      documentElement: html,
      body,
      scrollingElement: html,
      querySelector: () => null,
    })

    expect(() => resetScrollToTop({ nudge: false })).not.toThrow()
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

describe('route scroll restoration', () => {
  afterEach(() => {
    clearRouteScrollMemory()
    vi.unstubAllGlobals()
  })

  it('remembers each route scroll and defaults unseen routes to the top', () => {
    expect(routeScrollKey('/studio/sets', '?sort=loved')).toBe('/studio/sets?sort=loved')
    rememberRouteScroll('/studio/sets', 860)
    expect(readRouteScroll('/studio/sets')).toBe(860)
    expect(readRouteScroll('/studio/clients')).toBe(0)
  })

  it('treats Studio and public loading skeletons as pending so restore waits for real content', () => {
    expect(
      isRouteScrollPending({
        querySelector: (selector: string) => (selector === '.route-pending-skeleton' ? {} : null),
      }),
    ).toBe(true)
    expect(
      isRouteScrollPending({
        querySelector: (selector: string) => {
          if (selector === '.studio-shell') {
            return {
              querySelector: (inner: string) => (inner === ':scope > .skeleton-screen' ? {} : null),
            }
          }
          return null
        },
      }),
    ).toBe(true)
    expect(
      isRouteScrollPending({
        querySelector: (selector: string) =>
          selector === '.site-main > .page-enter > .skeleton-screen' ? {} : null,
      }),
    ).toBe(true)
    expect(
      isRouteScrollPending({
        querySelector: () => null,
      }),
    ).toBe(false)
  })

  it('pins document scroll to the top while a skeleton is short, then restores after content can hold the saved offset', () => {
    const html = { scrollTo: vi.fn(), scrollTop: 920, scrollLeft: 0, scrollHeight: 640 }
    const fakeWindow = {
      scrollY: 920,
      scrollTo: vi.fn((options?: ScrollToOptions | number, y?: number) => {
        if (typeof options === 'object' && options) {
          fakeWindow.scrollY = options.top ?? fakeWindow.scrollY
          html.scrollTop = fakeWindow.scrollY
          return
        }
        if (typeof options === 'number') {
          fakeWindow.scrollY = y ?? 0
          html.scrollTop = fakeWindow.scrollY
        }
      }),
      innerHeight: 640,
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        callback(0)
        return 1
      },
      cancelAnimationFrame: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }
    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', {
      documentElement: html,
      body: html,
      scrollingElement: html,
      querySelector: () => null,
    })

    resetScrollToTop()
    expect(html.scrollTop).toBe(0)

    html.scrollHeight = 2400
    restoreRouteScroll(860)
    expect(html.scrollTop).toBe(860)
    expect(clampScrollTop(860, 640, 640)).toBe(0)
    expect(clampScrollTop(860, 2400, 640)).toBe(860)
  })

  it('schedules a scroll-tile nudge after restoring a saved offset', () => {
    const source = readFileSync(path.join(ROOT, 'src/lib/route-scroll.ts'), 'utf8')
    const routeChange = readFileSync(
      path.join(ROOT, 'src/components/ScrollToTopOnRouteChange.tsx'),
      'utf8',
    )
    expect(source).toContain('scheduleScrollTileNudge()')
    expect(routeChange).toContain("window.history.scrollRestoration = 'manual'")
    expect(routeChange).toContain('saveBeforeNavigate')
    expect(routeChange).not.toContain('setTimeout(apply, 50)')
    expect(routeChange).not.toContain('setTimeout(apply, 120)')
    expect(routeChange).not.toContain('setTimeout(apply, 240)')
    expect(source).not.toContain('translateZ(0)')
  })
})
