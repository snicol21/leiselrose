import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  bindIosResumeRepaint,
  shouldRepaintOnPageShow,
  shouldRepaintOnVisibilityChange,
  startIosResumeRepaint,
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
  scrollHeight: number
  clientHeight: number
  scrollTo: (options?: ScrollToOptions) => void
  addEventListener: (type: string, listener: Listener) => void
  removeEventListener: (type: string, listener: Listener) => void
}

function createFakeNode(scrollTop = 0, scrollLeft = 0): FakeNode {
  const node: FakeNode = {
    style: { transform: '', webkitTransform: '' },
    offsetHeight: 1200,
    scrollTop,
    scrollLeft,
    scrollHeight: 2400,
    clientHeight: 640,
    scrollTo: (options?: ScrollToOptions) => {
      if (options && typeof options === 'object') {
        node.scrollTop = options.top ?? node.scrollTop
        node.scrollLeft = options.left ?? node.scrollLeft
      }
    },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }
  return node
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
  const enter = createFakeNode()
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
    innerHeight: 640,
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
    getComputedStyle: () => ({ overflowY: 'auto' }),
    requestAnimationFrame: vi.fn((callback: FrameRequestCallback) => {
      const id = nextFrame
      nextFrame += 1
      frames.set(id, callback)
      return id
    }),
    cancelAnimationFrame: vi.fn((id: number) => {
      frames.delete(id)
    }),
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
      if (selector === '.page-enter') return enter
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

  const dispatchWindow = (type: string) => {
    for (const listener of windowListeners.get(type) ?? []) listener()
  }

  return {
    html,
    body,
    main,
    enter,
    root,
    fakeWindow,
    fakeDocument,
    frames,
    documentListeners,
    windowListeners,
    flushFrames,
    dispatchVisibility,
    dispatchPageShow,
    dispatchWindow,
  }
}

function expectNoLayerPromotion(harness: ReturnType<typeof createHarness>) {
  expect(harness.html.style.transform).toBe('')
  expect(harness.body.style.transform).toBe('')
  expect(harness.main.style.transform).toBe('')
  expect(harness.enter.style.transform).toBe('')
  expect(harness.root.style.transform).toBe('')
  expect(harness.html.style.webkitTransform).toBe('')
  expect(harness.root.style.webkitTransform).toBe('')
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

  it('nudges scroll tiles on resume and keeps the current scroll coordinates', () => {
    const harness = createHarness()
    const handle = startIosResumeRepaint()

    expect(harness.fakeWindow.requestAnimationFrame).toHaveBeenCalled()
    expect(harness.root.scrollTop).toBe(639)
    expectNoLayerPromotion(harness)
    expect(harness.fakeWindow.scrollTo).toHaveBeenCalledWith({
      top: 480,
      left: 12,
      behavior: 'instant',
    })
    expect(harness.fakeWindow.scrollY).toBe(480)
    expect(harness.fakeWindow.scrollX).toBe(12)
    expect(harness.root.scrollLeft).toBe(8)

    harness.flushFrames()

    expectNoLayerPromotion(harness)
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
    expectNoLayerPromotion(harness)
    expect(harness.fakeWindow.scrollTo).not.toHaveBeenCalled()

    harness.dispatchVisibility('visible')
    expect(harness.root.scrollTop).toBe(639)
    expectNoLayerPromotion(harness)
    expect(harness.fakeWindow.scrollY).toBe(480)

    harness.flushFrames()
    expect(harness.root.scrollTop).toBe(640)
    expect(harness.fakeWindow.scrollY).toBe(480)

    unbind()
  })

  it('triggers on persisted pageshow and ignores a normal pageshow', () => {
    const harness = createHarness()
    const unbind = bindIosResumeRepaint()

    harness.dispatchPageShow(false)
    harness.flushFrames()
    expectNoLayerPromotion(harness)
    expect(harness.fakeWindow.scrollTo).not.toHaveBeenCalled()

    harness.dispatchPageShow(true)
    expect(harness.root.scrollTop).toBe(639)
    expectNoLayerPromotion(harness)
    expect(harness.fakeWindow.scrollY).toBe(480)

    harness.flushFrames()
    expect(harness.root.scrollTop).toBe(640)
    unbind()
  })

  it('cancels the resume nudge when the user starts scrolling', () => {
    const harness = createHarness()
    const unbind = bindIosResumeRepaint()

    harness.dispatchVisibility('visible')
    expect(harness.root.scrollTop).toBe(639)
    harness.root.scrollTop = 700
    harness.dispatchWindow('touchstart')
    harness.flushFrames()
    expect(harness.root.scrollTop).toBe(700)

    unbind()
  })

  it('cleans up listeners and pending frames so a later resume cannot repaint', () => {
    const harness = createHarness()
    const unbind = bindIosResumeRepaint()

    harness.dispatchVisibility('visible')
    expect(harness.frames.size).toBeGreaterThan(0)

    unbind()

    expect(harness.frames.size).toBe(0)
    expect(harness.documentListeners.get('visibilitychange')?.size ?? 0).toBe(0)
    expect(harness.windowListeners.get('pageshow')?.size ?? 0).toBe(0)

    harness.dispatchVisibility('visible')
    harness.dispatchPageShow(true)
    harness.flushFrames()
    expectNoLayerPromotion(harness)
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
    const recoveryLib = readFileSync(path.join(ROOT, 'src/lib/route-paint-recovery.ts'), 'utf8')
    const nudgeLib = readFileSync(path.join(ROOT, 'src/lib/scroll-tile-nudge.ts'), 'utf8')
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

    expect(layout).toContain('<ScrollToTopOnRouteChange />')
    expect(layout).toContain('<IosResumeRepaint />')
    expect(resume).toContain('useEffect(() => bindIosResumeRepaint(), [])')
    expect(resume).not.toContain('resetScrollToTop')
    expect(resumeLib).not.toContain('resetScrollToTop')
    expect(resumeLib).not.toContain('top: 0')
    expect(resumeLib).not.toContain('translateZ(0)')
    expect(recoveryLib).not.toContain('translateZ(0)')
    expect(nudgeLib).toContain("behavior: 'instant'")
    expect(nudgeLib).toContain('touchstart')
    expect(routeScroll).toContain('resetScrollToTop()')
    expect(routeScroll).toContain('shouldResetScrollOnRouteChange')
    expect(routeScroll).toContain('scheduleScrollTileNudge')
    expect(routeScroll).not.toContain('visibilitychange')
    expect(routeScroll).not.toContain('pageshow')
    expect(css).toContain('.page-enter {\n  animation: none;\n  opacity: 1;\n  transform: none;')
    expect(css).toContain('@keyframes page-enter {\n  from {\n    opacity: 0;\n  }\n  to {\n    opacity: 1;\n  }\n}')
    expect(css).not.toContain('animation: page-enter 320ms var(--ease) both')
    expect(css).not.toContain('animation: page-enter 320ms var(--ease) forwards')
    expect(css).not.toContain('transform: translateY(10px);\n  }\n  to {\n    opacity: 1;\n    transform: none;')
  })
})
