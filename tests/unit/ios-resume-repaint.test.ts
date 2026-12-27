import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  bindIosResumeRepaint,
  bindIosRouteRepaint,
  didClearRoutePending,
  IOS_ROUTE_REPAINT_SETTLE_MS,
  shouldRepaintOnPageShow,
  shouldRepaintOnRouteChange,
  shouldRepaintOnVisibilityChange,
  startIosResumeRepaint,
  startIosRouteRepaint,
} from '../../src/lib/ios-resume-repaint'

const ROOT = path.resolve(__dirname, '../..')

type Listener = (event?: { persisted?: boolean }) => void

type FakeStyle = {
  transform: string
  webkitTransform: string
}

type FakeNode = {
  style: FakeStyle
  offsetHeight: number
  scrollTop: number
  scrollLeft: number
}

function createFakeNode(scrollTop = 0, scrollLeft = 0): FakeNode {
  return {
    style: { transform: '', webkitTransform: '' },
    offsetHeight: 1200,
    scrollTop,
    scrollLeft,
  }
}

function createHarness(options?: {
  scrollY?: number
  scrollX?: number
  rootTop?: number
  rootLeft?: number
  visibilityState?: string
}) {
  const html = createFakeNode()
  const body = createFakeNode()
  const main = createFakeNode()
  const root = createFakeNode(options?.rootTop ?? 640, options?.rootLeft ?? 8)
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrame = 1
  const documentListeners = new Map<string, Set<Listener>>()
  const windowListeners = new Map<string, Set<Listener>>()

  const addListener = (store: Map<string, Set<Listener>>, type: string, listener: Listener) => {
    const set = store.get(type) ?? new Set<Listener>()
    set.add(listener)
    store.set(type, set)
  }

  const removeListener = (store: Map<string, Set<Listener>>, type: string, listener: Listener) => {
    store.get(type)?.delete(listener)
  }

  const fakeWindow = {
    scrollY: options?.scrollY ?? 480,
    scrollX: options?.scrollX ?? 12,
    scrollTo: vi.fn((scrollOptions?: ScrollToOptions | number, y?: number) => {
      if (typeof scrollOptions === 'object' && scrollOptions) {
        fakeWindow.scrollY = scrollOptions.top ?? fakeWindow.scrollY
        fakeWindow.scrollX = scrollOptions.left ?? fakeWindow.scrollX
        return
      }
      if (typeof scrollOptions === 'number' && typeof y === 'number') {
        fakeWindow.scrollX = scrollOptions
        fakeWindow.scrollY = y
      }
    }),
    requestAnimationFrame: vi.fn((callback: FrameRequestCallback) => {
      const id = nextFrame
      nextFrame += 1
      frames.set(id, callback)
      return id
    }),
    cancelAnimationFrame: vi.fn((id: number) => {
      frames.delete(id)
    }),
    setTimeout: (...args: Parameters<typeof setTimeout>) => setTimeout(...args),
    clearTimeout: (...args: Parameters<typeof clearTimeout>) => clearTimeout(...args),
    addEventListener: vi.fn((type: string, listener: Listener) => {
      addListener(windowListeners, type, listener)
    }),
    removeEventListener: vi.fn((type: string, listener: Listener) => {
      removeListener(windowListeners, type, listener)
    }),
  }

  const fakeDocument = {
    visibilityState: options?.visibilityState ?? 'visible',
    documentElement: html,
    body,
    querySelector: (selector: string) => {
      if (selector === 'main') return main
      if (selector === '[data-scroll-root]') return root
      return null
    },
    addEventListener: vi.fn((type: string, listener: Listener) => {
      addListener(documentListeners, type, listener)
    }),
    removeEventListener: vi.fn((type: string, listener: Listener) => {
      removeListener(documentListeners, type, listener)
    }),
  }

  vi.stubGlobal('window', fakeWindow)
  vi.stubGlobal('document', fakeDocument)

  const flushFrames = () => {
    const pending = [...frames.entries()]
    frames.clear()
    for (const [, callback] of pending) callback(0)
  }

  const dispatchVisibility = (visibilityState: string) => {
    fakeDocument.visibilityState = visibilityState
    for (const listener of documentListeners.get('visibilitychange') ?? []) listener()
  }

  const dispatchPageShow = (persisted: boolean) => {
    for (const listener of windowListeners.get('pageshow') ?? []) listener({ persisted })
  }

  return {
    html,
    body,
    main,
    root,
    fakeWindow,
    fakeDocument,
    frames,
    documentListeners,
    windowListeners,
    flushFrames,
    dispatchVisibility,
    dispatchPageShow,
  }
}

describe('iOS resume repaint gates', () => {
  it('repaints only when the document is visible or a persisted pageshow fires', () => {
    expect(shouldRepaintOnVisibilityChange('visible')).toBe(true)
    expect(shouldRepaintOnVisibilityChange('hidden')).toBe(false)
    expect(shouldRepaintOnPageShow(true)).toBe(true)
    expect(shouldRepaintOnPageShow(false)).toBe(false)
  })
})

describe('IosResumeRepaint', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('forces a compositor cue on resume and keeps the current scroll coordinates', () => {
    const harness = createHarness()
    const handle = startIosResumeRepaint()

    expect(harness.fakeWindow.requestAnimationFrame).toHaveBeenCalled()
    harness.flushFrames()

    expect(harness.main.style.transform).toBe('translateZ(0)')
    expect(harness.html.style.transform).toBe('translateZ(0)')
    expect(harness.fakeWindow.scrollTo).toHaveBeenCalledWith({
      top: 480,
      left: 12,
      behavior: 'instant',
    })
    expect(harness.fakeWindow.scrollY).toBe(480)
    expect(harness.fakeWindow.scrollX).toBe(12)
    expect(harness.root.scrollTop).toBe(640)
    expect(harness.root.scrollLeft).toBe(8)

    harness.flushFrames()

    expect(harness.main.style.transform).toBe('')
    expect(harness.html.style.transform).toBe('')
    expect(harness.fakeWindow.scrollY).toBe(480)
    expect(harness.root.scrollTop).toBe(640)
    expect(harness.fakeWindow.scrollTo).not.toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    })

    handle.cancel()
  })

  it('triggers on visibilitychange when visible and ignores hidden', () => {
    const harness = createHarness({ visibilityState: 'hidden' })
    const unbind = bindIosResumeRepaint()

    harness.dispatchVisibility('hidden')
    harness.flushFrames()
    expect(harness.main.style.transform).toBe('')
    expect(harness.fakeWindow.scrollTo).not.toHaveBeenCalled()

    harness.dispatchVisibility('visible')
    harness.flushFrames()
    expect(harness.main.style.transform).toBe('translateZ(0)')
    expect(harness.fakeWindow.scrollY).toBe(480)
    expect(harness.root.scrollTop).toBe(640)

    harness.flushFrames()
    expect(harness.main.style.transform).toBe('')
    expect(harness.fakeWindow.scrollY).toBe(480)

    unbind()
  })

  it('triggers on persisted pageshow and ignores a normal pageshow', () => {
    const harness = createHarness()
    const unbind = bindIosResumeRepaint()

    harness.dispatchPageShow(false)
    harness.flushFrames()
    expect(harness.main.style.transform).toBe('')
    expect(harness.fakeWindow.scrollTo).not.toHaveBeenCalled()

    harness.dispatchPageShow(true)
    harness.flushFrames()
    expect(harness.html.style.webkitTransform).toBe('translateZ(0)')
    expect(harness.fakeWindow.scrollY).toBe(480)
    expect(harness.root.scrollTop).toBe(640)

    harness.flushFrames()
    expect(harness.html.style.webkitTransform).toBe('')
    unbind()
  })

  it('cleans up listeners and pending frames so a later resume cannot repaint', () => {
    const harness = createHarness()
    const unbind = bindIosResumeRepaint()

    harness.dispatchVisibility('visible')
    expect(harness.frames.size).toBe(1)

    unbind()

    expect(harness.frames.size).toBe(0)
    expect(harness.documentListeners.get('visibilitychange')?.size ?? 0).toBe(0)
    expect(harness.windowListeners.get('pageshow')?.size ?? 0).toBe(0)

    harness.dispatchVisibility('visible')
    harness.dispatchPageShow(true)
    harness.flushFrames()
    expect(harness.main.style.transform).toBe('')
    expect(harness.fakeWindow.scrollY).toBe(480)
    expect(harness.root.scrollTop).toBe(640)
  })
})

describe('resume repaint stays independent of route scroll reset', () => {
  it('mounts IosResumeRepaint beside ScrollToTopOnRouteChange without changing route reset', () => {
    const layout = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
    const resume = readFileSync(path.join(ROOT, 'src/components/IosResumeRepaint.tsx'), 'utf8')
    const routeScroll = readFileSync(
      path.join(ROOT, 'src/components/ScrollToTopOnRouteChange.tsx'),
      'utf8',
    )
    const resumeLib = readFileSync(path.join(ROOT, 'src/lib/ios-resume-repaint.ts'), 'utf8')
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

    expect(layout).toContain('<ScrollToTopOnRouteChange />')
    expect(layout).toContain('<IosResumeRepaint />')
    expect(resume).toContain('useEffect(() => bindIosResumeRepaint(), [])')
    expect(resume).toContain('useEffect(() => bindIosRouteRepaint(), [])')
    expect(resume).toContain('startIosRouteRepaint()')
    expect(resume).toContain('usePathname()')
    expect(resume).not.toContain('resetScrollToTop')
    expect(resumeLib).not.toContain('resetScrollToTop')
    expect(resumeLib).not.toContain('top: 0')
    expect(routeScroll).toContain('resetScrollToTop()')
    expect(routeScroll).toContain('shouldResetScrollOnRouteChange')
    expect(routeScroll).not.toContain('visibilitychange')
    expect(routeScroll).not.toContain('pageshow')
    expect(css).toContain('.page-enter {\n  animation: page-enter 320ms var(--ease);\n  animation-fill-mode: none;')
    expect(css).toContain('@keyframes page-enter {\n  from {\n    opacity: 0;\n    transform: translateY(10px);\n  }\n  to {\n    opacity: 1;\n    transform: none;\n  }\n}')
    expect(css).not.toContain('animation: page-enter 320ms var(--ease) both')
    expect(css).not.toContain('animation: page-enter 320ms var(--ease) forwards')
  })
})

describe('iOS route transition repaint gates', () => {
  it('repaints on first paint and later pathname changes', () => {
    expect(shouldRepaintOnRouteChange(null, '/studio/sets')).toBe(true)
    expect(shouldRepaintOnRouteChange('/studio', '/studio/sets')).toBe(true)
    expect(shouldRepaintOnRouteChange('/studio/sets', '/studio/sets')).toBe(false)
    expect(shouldRepaintOnRouteChange('/studio', '')).toBe(false)
  })

  it('detects the skeleton pending class clearing on the shared hosts', () => {
    expect(didClearRoutePending('studio-shell is-route-pending', 'studio-shell')).toBe(true)
    expect(didClearRoutePending('site-main wrap is-route-pending', 'site-main wrap')).toBe(true)
    expect(didClearRoutePending('studio-shell', 'studio-shell is-route-pending')).toBe(false)
    expect(didClearRoutePending('studio-shell', 'studio-shell')).toBe(false)
  })
})

describe('IosRouteRepaint', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('nudges the compositor after a route commit and again after the entrance settles', () => {
    vi.useFakeTimers()
    const harness = createHarness()
    const handle = startIosRouteRepaint()

    harness.flushFrames()
    expect(harness.root.style.transform).toBe('translateZ(0)')
    expect(harness.main.style.transform).toBe('')
    expect(harness.html.style.transform).toBe('')
    expect(harness.root.scrollTop).toBe(640)

    harness.flushFrames()
    expect(harness.root.style.transform).toBe('')
    expect(harness.root.scrollTop).toBe(640)

    harness.root.scrollTop = 910
    vi.advanceTimersByTime(IOS_ROUTE_REPAINT_SETTLE_MS)
    harness.flushFrames()
    expect(harness.root.style.transform).toBe('translateZ(0)')
    expect(harness.main.style.transform).toBe('')
    expect(harness.html.style.transform).toBe('')
    expect(harness.fakeWindow.scrollY).toBe(480)
    expect(harness.root.scrollTop).toBe(910)

    handle.cancel()
    expect(harness.root.scrollTop).toBe(910)
  })

  it('repaints when a route pending class clears and when page-enter ends', () => {
    const harness = createHarness()
    const observers: Array<{
      callback: MutationCallback
      observe: ReturnType<typeof vi.fn>
      disconnect: ReturnType<typeof vi.fn>
    }> = []

    class FakeMutationObserver {
      callback: MutationCallback
      observe = vi.fn()
      disconnect = vi.fn()
      constructor(callback: MutationCallback) {
        this.callback = callback
        observers.push(this)
      }
    }

    vi.stubGlobal('MutationObserver', FakeMutationObserver)

    const animationListeners = new Set<(event: { animationName: string }) => void>()
    harness.fakeDocument.addEventListener = vi.fn((type: string, listener: (event?: { persisted?: boolean; animationName?: string }) => void) => {
      if (type === 'animationend') {
        animationListeners.add(listener as (event: { animationName: string }) => void)
        return
      }
      const set = harness.documentListeners.get(type) ?? new Set()
      set.add(listener)
      harness.documentListeners.set(type, set)
    }) as typeof harness.fakeDocument.addEventListener
    harness.fakeDocument.removeEventListener = vi.fn((type: string, listener: (event?: { persisted?: boolean }) => void) => {
      if (type === 'animationend') {
        animationListeners.delete(listener as (event: { animationName: string }) => void)
        return
      }
      harness.documentListeners.get(type)?.delete(listener)
    }) as typeof harness.fakeDocument.removeEventListener

    const unbind = bindIosRouteRepaint()
    expect(observers).toHaveLength(1)

    const pendingHost = {
      className: 'studio-shell',
      matches: (selector: string) => selector.includes('studio-shell'),
    }
    observers[0]?.callback(
      [
        {
          type: 'attributes',
          attributeName: 'class',
          oldValue: 'studio-shell is-route-pending',
          target: pendingHost,
        } as unknown as MutationRecord,
      ],
      observers[0] as unknown as MutationObserver,
    )
    harness.flushFrames()
    expect(harness.root.style.transform).toBe('translateZ(0)')
    expect(harness.main.style.transform).toBe('')
    harness.flushFrames()
    expect(harness.root.style.transform).toBe('')

    for (const listener of animationListeners) listener({ animationName: 'page-enter-fade' })
    harness.flushFrames()
    expect(harness.root.style.webkitTransform).toBe('translateZ(0)')
    expect(harness.html.style.webkitTransform).toBe('')
    expect(harness.root.scrollTop).toBe(640)

    unbind()
    expect(observers[0]?.disconnect).toHaveBeenCalled()
    expect(animationListeners.size).toBe(0)
  })
})
