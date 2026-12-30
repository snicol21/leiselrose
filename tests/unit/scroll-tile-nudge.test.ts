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

  const html = {
    scrollTop: options?.scrollTop ?? 420,
    scrollLeft: 0,
    scrollHeight: options?.scrollHeight ?? 2400,
    clientHeight: options?.clientHeight ?? 640,
  }

  const fakeWindow = {
    scrollY: options?.scrollTop ?? 420,
    scrollX: 0,
    innerHeight: options?.clientHeight ?? 640,
    scrollTo: vi.fn((opts?: ScrollToOptions | number, y?: number) => {
      if (opts && typeof opts === 'object') {
        fakeWindow.scrollY = opts.top ?? fakeWindow.scrollY
        html.scrollTop = fakeWindow.scrollY
        return
      }
      if (typeof opts === 'number') {
        fakeWindow.scrollY = y ?? 0
        html.scrollTop = fakeWindow.scrollY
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
    addEventListener: vi.fn((type: string, listener: Listener) => add(type, listener)),
    removeEventListener: vi.fn((type: string, listener: Listener) => remove(type, listener)),
  }

  vi.stubGlobal('window', fakeWindow)
  vi.stubGlobal('document', {
    documentElement: html,
    body: { scrollHeight: html.scrollHeight },
    querySelector: () => null,
  })

  const flushFrames = () => {
    const pending = [...frames.entries()]
    frames.clear()
    for (const [, callback] of pending) callback(0)
  }

  const dispatch = (type: string) => {
    for (const listener of listeners.get(type) ?? []) listener()
  }

  return { html, fakeWindow, frames, flushFrames, dispatch, listeners }
}

describe('scroll tile nudge', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('nudges document scroll by 1px and restores the original offset', () => {
    const harness = createHarness({ scrollTop: 420 })
    const handle = startScrollTileNudge()

    expect(harness.fakeWindow.scrollY).toBe(419)
    expect(harness.fakeWindow.scrollTo).toHaveBeenCalledWith({
      top: 419,
      left: 0,
      behavior: 'instant',
    })

    harness.flushFrames()
    expect(harness.fakeWindow.scrollY).toBe(420)
    handle.cancel()
  })

  it('nudges forward when the document is already at the top', () => {
    const harness = createHarness({ scrollTop: 0 })
    startScrollTileNudge()
    expect(harness.fakeWindow.scrollY).toBe(1)
    harness.flushFrames()
    expect(harness.fakeWindow.scrollY).toBe(0)
  })

  it('does not snap back if scroll moved before the restore frame', () => {
    const harness = createHarness({ scrollTop: 420 })
    startScrollTileNudge()
    expect(harness.fakeWindow.scrollY).toBe(419)
    harness.fakeWindow.scrollY = 1012
    harness.html.scrollTop = 1012
    harness.flushFrames()
    expect(harness.fakeWindow.scrollY).toBe(1012)
  })

  it('cancels immediately on user scroll intent and does not snap back', () => {
    const harness = createHarness({ scrollTop: 420 })
    startScrollTileNudge()
    expect(harness.fakeWindow.scrollY).toBe(419)

    harness.fakeWindow.scrollY = 460
    harness.html.scrollTop = 460
    harness.dispatch('touchstart')
    harness.flushFrames()

    expect(harness.fakeWindow.scrollY).toBe(460)
    expect(harness.frames.size).toBe(0)
  })

  it('skips the nudge when the page cannot scroll', () => {
    const harness = createHarness({ scrollTop: 0, scrollHeight: 640, clientHeight: 640 })
    startScrollTileNudge()
    expect(harness.fakeWindow.scrollY).toBe(0)
    expect(harness.fakeWindow.scrollTo).not.toHaveBeenCalled()
  })

  it('does not restore the old offset after navigation already moved scroll', () => {
    const harness = createHarness({ scrollTop: 420 })
    const handle = startScrollTileNudge()
    expect(harness.fakeWindow.scrollY).toBe(419)
    harness.fakeWindow.scrollY = 0
    harness.html.scrollTop = 0
    handle.cancel()
    expect(harness.fakeWindow.scrollY).toBe(0)
  })

  it('replaces an in-flight nudge so restore retries cannot stack offsets', () => {
    const harness = createHarness({ scrollTop: 420 })
    scheduleScrollTileNudge()
    expect(harness.fakeWindow.scrollY).toBe(419)
    scheduleScrollTileNudge()
    expect(harness.fakeWindow.scrollY).toBe(419)
    harness.flushFrames()
    expect(harness.fakeWindow.scrollY).toBe(420)
  })
})
