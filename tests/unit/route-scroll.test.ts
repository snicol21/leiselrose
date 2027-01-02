import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clampScrollTop,
  clearRouteScrollMemory,
  consumeNavScrollToTop,
  handlePrimaryNavClick,
  isRouteScrollPending,
  navTapToTopBehavior,
  normalizeRouteHash,
  peekNavScrollToTopKey,
  readRouteScroll,
  rememberRouteScroll,
  requestNavScrollToTop,
  resetScrollToTop,
  restoreRouteScroll,
  routeScrollKey,
  scrollWindowToTop,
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
        querySelector: (selector: string) => (selector === '.loading-hold' ? {} : null),
      }),
    ).toBe(true)
    expect(
      isRouteScrollPending({
        querySelector: (selector: string) => (selector === '.delayed-loading.is-visible' ? {} : null),
      }),
    ).toBe(true)
    expect(
      isRouteScrollPending({
        querySelector: () => null,
      }),
    ).toBe(false)
  })

  it('keeps a loading hold from stacking on the real page and inflating scroll height', () => {
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
    expect(css).toContain('.site-main:has(> .loading-hold) > :not(.loading-hold)')
    expect(css).toContain('.loading-hold { display: block; width: 100%; max-width: 100%; min-width: 0; }')
    expect(css).toContain('.route-pending-skeleton,')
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
    expect(routeChange).toContain('delete document.documentElement.dataset.scrollRestore')
    expect(routeChange).toContain('const historyTraversal = consumeHistoryTraversal()')
    expect(routeChange).not.toContain('consumeHistoryTraversal() || Boolean(document.documentElement.dataset.scrollRestore)')
    expect(routeChange).toContain('consumeNavScrollToTop')
    expect(routeChange).toContain('installHistoryScrollEntries')
    expect(routeChange).toContain('currentScrollEntryKey')
    expect(routeChange).toContain("window.addEventListener('popstate'")
    expect(source).toContain('lrScrollEntry')
    expect(source).toContain('lr-entry-scroll:')
    expect(source).not.toContain('lr-route-scroll:')
    expect(routeChange).not.toContain('setTimeout(apply, 50)')
    expect(routeChange).not.toContain('setTimeout(apply, 120)')
    expect(routeChange).not.toContain('setTimeout(apply, 240)')
    expect(source).not.toContain('translateZ(0)')
    expect(source).toContain('window.scrollTo.bind(window)')
  })
})

describe('primary nav scroll restoration', () => {
  afterEach(() => {
    clearRouteScrollMemory()
    vi.unstubAllGlobals()
  })

  function stubNavWindow(options?: {
    pathname?: string
    search?: string
    reduceMotion?: boolean
    scrollY?: number
  }) {
    const html = { scrollTo: vi.fn(), scrollTop: options?.scrollY ?? 640, scrollLeft: 0 }
    const body = { scrollTo: vi.fn(), scrollTop: options?.scrollY ?? 640, scrollLeft: 0 }
    const windowScrollTo = vi.fn()
    const fakeWindow = {
      scrollTo: windowScrollTo,
      scrollY: options?.scrollY ?? 640,
      location: {
        origin: 'http://localhost:3000',
        pathname: options?.pathname ?? '/lookbook',
        search: options?.search ?? '',
        href: `http://localhost:3000${options?.pathname ?? '/lookbook'}`,
      },
      history: {
        state: { lrScrollEntry: 'entry-lookbook' },
        pushState: () => undefined,
        replaceState: () => undefined,
      },
      matchMedia: (query: string) => ({
        matches: Boolean(options?.reduceMotion) && query.includes('prefers-reduced-motion'),
      }),
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        callback(0)
        return 1
      },
      cancelAnimationFrame: () => undefined,
      setTimeout: () => 1,
      clearTimeout: () => undefined,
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
    return { fakeWindow, html, body, windowScrollTo }
  }

  function clickEvent(overrides?: Partial<{
    defaultPrevented: boolean
    button: number
    metaKey: boolean
    ctrlKey: boolean
    shiftKey: boolean
    altKey: boolean
  }>) {
    return {
      defaultPrevented: false,
      button: 0,
      metaKey: false,
      ctrlKey: false,
      shiftKey: false,
      altKey: false,
      preventDefault: vi.fn(),
      ...overrides,
    }
  }

  it('starts a top-nav or Studio-nav destination at the top even when a saved offset exists', () => {
    stubNavWindow({ pathname: '/' })
    rememberRouteScroll('/lookbook', 860)
    const event = clickEvent()

    expect(handlePrimaryNavClick(event, '/lookbook')).toBe('navigate-top')
    expect(peekNavScrollToTopKey()).toBe('/lookbook')
    expect(consumeNavScrollToTop('/lookbook')).toBe(true)
  })

  it('starts a hamburger drawer destination at the top', () => {
    stubNavWindow({ pathname: '/lookbook' })
    rememberRouteScroll('/studio', 540)
    const event = clickEvent()

    expect(handlePrimaryNavClick(event, '/studio')).toBe('navigate-top')
    expect(peekNavScrollToTopKey()).toBe('/studio')
    expect(consumeNavScrollToTop('/studio')).toBe(true)
  })

  it('does not treat a hash nav link as tap-to-top on the same path', () => {
    stubNavWindow({ pathname: '/legal', scrollY: 420 })
    const event = clickEvent()

    expect(handlePrimaryNavClick(event, '/legal#privacy')).toBe('navigate-top')
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(peekNavScrollToTopKey()).toBeNull()
  })

  it('keeps Back and Forward restoration when no nav click signaled a top reset', () => {
    rememberRouteScroll('/lookbook', 860)
    rememberRouteScroll('/lookbook/12', 40)
    expect(peekNavScrollToTopKey()).toBeNull()
    expect(consumeNavScrollToTop('/lookbook')).toBe(false)
    expect(readRouteScroll('/lookbook')).toBe(860)
    expect(readRouteScroll('/lookbook/12')).toBe(40)
  })

  it('smooth-scrolls to the top when the active nav item is tapped', () => {
    const { windowScrollTo } = stubNavWindow({ pathname: '/lookbook', scrollY: 720 })
    rememberRouteScroll('entry-lookbook', 720)
    const event = clickEvent()

    expect(handlePrimaryNavClick(event, '/lookbook')).toBe('tap-to-top')
    expect(event.preventDefault).toHaveBeenCalled()
    expect(windowScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'smooth' })
    expect(readRouteScroll('entry-lookbook')).toBe(0)
    expect(peekNavScrollToTopKey()).toBeNull()
  })

  it('uses instant tap-to-top when reduced motion is preferred', () => {
    const { windowScrollTo, html } = stubNavWindow({
      pathname: '/studio/sets',
      reduceMotion: true,
      scrollY: 510,
    })
    const event = clickEvent()

    expect(navTapToTopBehavior({ matches: true })).toBe('auto')
    expect(navTapToTopBehavior({ matches: false })).toBe('smooth')
    expect(handlePrimaryNavClick(event, '/studio/sets')).toBe('tap-to-top')
    expect(windowScrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'auto' })
    expect(html.scrollTop).toBe(0)
  })

  it('ignores modified nav clicks so Back restoration stays intact', () => {
    stubNavWindow({ pathname: '/' })
    rememberRouteScroll('/lookbook', 640)
    expect(handlePrimaryNavClick(clickEvent({ metaKey: true }), '/lookbook')).toBe('ignored')
    expect(handlePrimaryNavClick(clickEvent({ button: 1 }), '/lookbook')).toBe('ignored')
    expect(peekNavScrollToTopKey()).toBeNull()
    expect(readRouteScroll('/lookbook')).toBe(640)
  })

  it('calls window.scrollTo with window as this during tap-to-top', () => {
    const fakeWindow = {
      scrollY: 300,
      location: { origin: 'http://localhost:3000', pathname: '/', search: '' },
      matchMedia: () => ({ matches: false }),
      scrollTo(this: unknown, options?: ScrollToOptions | number) {
        if (this !== fakeWindow) {
          throw new TypeError("Failed to execute 'scrollTo' on 'Window': Illegal invocation")
        }
        if (typeof options === 'object' && options) fakeWindow.scrollY = options.top ?? fakeWindow.scrollY
      },
      requestAnimationFrame: (callback: FrameRequestCallback) => {
        callback(0)
        return 1
      },
      setTimeout: () => 1,
      clearTimeout: () => undefined,
    }
    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', {
      documentElement: { scrollTop: 300, scrollLeft: 0 },
      body: { scrollTop: 300, scrollLeft: 0 },
      scrollingElement: { scrollTop: 300, scrollLeft: 0 },
      querySelector: () => null,
    })

    expect(() => scrollWindowToTop('smooth')).not.toThrow()
    expect(fakeWindow.scrollY).toBe(0)
  })

  it('wires top-nav and Studio-nav links to the shared nav scroll handler', () => {
    const header = readFileSync(path.join(ROOT, 'src/components/SiteHeaderClient.tsx'), 'utf8')
    const studioNav = readFileSync(path.join(ROOT, 'src/components/StudioNav.tsx'), 'utf8')
    const footer = readFileSync(path.join(ROOT, 'src/components/SiteFooterClient.tsx'), 'utf8')
    const navLink = readFileSync(path.join(ROOT, 'src/components/NavLink.tsx'), 'utf8')
    expect(navLink).toContain('handlePrimaryNavClick')
    expect(header).toContain("from './NavLink'")
    expect(header).toContain('href="/studio"')
    expect(header).toContain('id="site-menu"')
    expect(header).not.toContain("from 'next/link'")
    expect(studioNav).toContain("from '@/components/NavLink'")
    expect(studioNav).toContain('STUDIO_NAV_LINKS')
    expect(studioNav).toContain('STUDIO_MOBILE_PRIMARY_LINKS')
    expect(studioNav).toContain('STUDIO_MOBILE_MORE_LINKS')
    expect(studioNav).not.toContain("from 'next/link'")
    expect(footer).toContain("from '@/components/NavLink'")
    expect(footer).not.toContain("from 'next/link'")
  })

  it('does not treat a later Back visit as a pending nav top reset', () => {
    stubNavWindow({ pathname: '/' })
    requestNavScrollToTop('/lookbook')
    expect(consumeNavScrollToTop('/')).toBe(false)
    expect(peekNavScrollToTopKey()).toBe('/lookbook')
    rememberRouteScroll('/lookbook', 860)
    expect(readRouteScroll('/lookbook')).toBe(860)
  })
})
