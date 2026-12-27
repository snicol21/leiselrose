import { afterEach, describe, expect, it, vi } from 'vitest'
import { scheduleScrollTileNudge, startScrollTileNudge } from '../../src/lib/scroll-tile-nudge'

type Listener = () => void

function createHarness(options?: { scrollTop?: number; scrollHeight?: number; clientHeight?: number }) {
  const listeners = new Map<string, Set<Listener>>()
  const frames = new Map<number, FrameRequestCallback>()
  let nextFrame = 1

  const add = (type: string, listener: Listener) => {
    const set = listeners.get(type) ?? new Set<Listener>()
    set.add(listener)
    listeners.set(type, set)
  }
  const remove = (type: string, listener: Listener) => {
    listeners.get(type)?.delete(listener)
  }

  const root = {
    scrollTop: options?.scrollTop ?? 420,
    scrollLeft: 0,
    scrollHeight: options?.scrollHeight ?? 2400,
    clientHeight: options?.clientHeight ?? 640,
    scrollTo: vi.fn((opts?: ScrollToOptions) => {
      if (opts && typeof opts === 'object') {
        root.scrollTop = opts.top ?? root.scrollTop
        root.scrollLeft = opts.left ?? root.scrollLeft
      }
    }),
    addEventListener: vi.fn((type: string, listener: Listener) => add(`root:${type}`, listener)),
    removeEventListener: vi.fn((type: string, listener: Listener) => remove(`root:${type}`, listener)),
  }

  const fakeWindow = {
    scrollY: 0,
    scrollX: 0,
    innerHeight: 640,
    scrollTo: vi.fn(),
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
    addEventListener: vi.fn((type: string, listener: Listener) => add(type, listener)),
    removeEventListener: vi.fn((type: string, listener: Listener) => remove(type, listener)),
  }

  vi.stubGlobal('window', fakeWindow)
  vi.stubGlobal('document', {
    documentElement: { scrollTop: 0, scrollLeft: 0, scrollHeight: 2400, clientHeight: 640 },
    body: { scrollHeight: 2400 },
    querySelector: (selector: string) => (selector === '[data-scroll-root]' ? root : null),
  })

  const flushFrames = () => {
    const pending = [...frames.entries()]
    frames.clear()
    for (const [, callback] of pending) callback(0)
  }

  const dispatch = (type: string) => {
    for (const listener of listeners.get(type) ?? []) listener()
    for (const listener of listeners.get(`root:${type}`) ?? []) listener()
  }

  return { root, fakeWindow, frames, flushFrames, dispatch, listeners }
}

describe('scroll tile nudge', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('nudges the inner scroller by 1px and restores the original offset', () => {
    const harness = createHarness({ scrollTop: 420 })
    const handle = startScrollTileNudge()

    expect(harness.root.scrollTop).toBe(419)
    expect(harness.root.scrollTo).toHaveBeenCalledWith({
      top: 419,
      left: 0,
      behavior: 'instant',
    })

    harness.flushFrames()
    expect(harness.root.scrollTop).toBe(420)
    handle.cancel()
  })

  it('nudges forward when the scroller is already at the top', () => {
    const harness = createHarness({ scrollTop: 0 })
    startScrollTileNudge()
    expect(harness.root.scrollTop).toBe(1)
    harness.flushFrames()
    expect(harness.root.scrollTop).toBe(0)
  })

  it('cancels immediately on user scroll intent and does not snap back', () => {
    const harness = createHarness({ scrollTop: 420 })
    startScrollTileNudge()
    expect(harness.root.scrollTop).toBe(419)

    harness.root.scrollTop = 460
    harness.dispatch('touchstart')
    harness.flushFrames()

    expect(harness.root.scrollTop).toBe(460)
    expect(harness.frames.size).toBe(0)
  })

  it('skips the nudge when the page cannot scroll', () => {
    const harness = createHarness({ scrollTop: 0, scrollHeight: 640, clientHeight: 640 })
    startScrollTileNudge()
    expect(harness.root.scrollTop).toBe(0)
    expect(harness.root.scrollTo).not.toHaveBeenCalled()
  })

  it('replaces an in-flight nudge so restore retries cannot stack offsets', () => {
    const harness = createHarness({ scrollTop: 420 })
    scheduleScrollTileNudge()
    expect(harness.root.scrollTop).toBe(419)
    scheduleScrollTileNudge()
    expect(harness.root.scrollTop).toBe(419)
    harness.flushFrames()
    expect(harness.root.scrollTop).toBe(420)
  })
})
