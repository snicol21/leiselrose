import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { recoverStuckRoutePaint, startRoutePaintRecovery } from '../../src/lib/route-paint-recovery'

const ROOT = path.resolve(__dirname, '../..')

describe('route paint recovery', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('clears a stuck route-pending class so page content cannot stay hidden', () => {
    const pending = {
      classList: {
        removed: [] as string[],
        remove(name: string) {
          this.removed.push(name)
        },
      },
    }
    const scope = {
      querySelectorAll: (selector: string) => (selector === '.is-route-pending' ? [pending] : []),
      querySelector: () => null,
    }
    vi.stubGlobal('HTMLElement', class HTMLElement {})
    recoverStuckRoutePaint(scope as unknown as ParentNode)
    expect(pending.classList.removed).toEqual(['is-route-pending'])
  })

  it('forces a page-enter layer back to visible if WebKit left it transparent', () => {
    const enter = {
      style: { opacity: '', animation: '' },
    }
    vi.stubGlobal('HTMLElement', class HTMLElement {})
    Object.setPrototypeOf(enter, HTMLElement.prototype)
    vi.stubGlobal('getComputedStyle', () => ({ opacity: '0' }))
    const scope = {
      querySelectorAll: () => [],
      querySelector: (selector: string) => (selector === '.page-enter' ? enter : null),
    }
    recoverStuckRoutePaint(scope as unknown as ParentNode)
    expect(enter.style.opacity).toBe('1')
    expect(enter.style.animation).toBe('none')
  })

  it('never applies translateZ to tall page or scroll containers', () => {
    const recovery = readFileSync(path.join(ROOT, 'src/lib/route-paint-recovery.ts'), 'utf8')
    const resume = readFileSync(path.join(ROOT, 'src/lib/ios-resume-repaint.ts'), 'utf8')
    const css = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')

    expect(recovery).not.toContain('translateZ(0)')
    expect(resume).not.toContain('translateZ(0)')
    expect(recovery).toContain('scheduleScrollTileNudge')
    expect(css).toContain('.page-enter {\n  animation: none;\n  opacity: 1;\n  transform: none;\n}')
    expect(css).not.toContain('@keyframes page-enter {\n  from {\n    opacity: 0;\n    transform: translateY(10px);')
  })

  it('runs a scroll-tile nudge on route commit and cancels pending frames', () => {
    const html = {
      style: { transform: '', webkitTransform: '' },
      scrollTop: 0,
      scrollLeft: 0,
      scrollHeight: 2400,
      clientHeight: 640,
    }
    const root = {
      style: { transform: '', webkitTransform: '' },
      scrollTop: 420,
      scrollLeft: 0,
      scrollHeight: 2400,
      clientHeight: 640,
      scrollTo: vi.fn((options?: ScrollToOptions) => {
        if (options && typeof options === 'object') {
          root.scrollTop = options.top ?? root.scrollTop
          root.scrollLeft = options.left ?? root.scrollLeft
        }
      }),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }
    const frames = new Map<number, FrameRequestCallback>()
    let nextFrame = 1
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
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }
    vi.stubGlobal('window', fakeWindow)
    vi.stubGlobal('document', {
      documentElement: html,
      body: html,
      querySelector: (selector: string) => (selector === '[data-scroll-root]' ? root : null),
      querySelectorAll: () => [],
    })
    vi.stubGlobal('getComputedStyle', () => ({ opacity: '1' }))
    vi.stubGlobal('HTMLElement', class HTMLElement {})

    const handle = startRoutePaintRecovery()
    expect(root.scrollTop).toBe(419)
    expect(html.style.transform).toBe('')
    expect(root.style.transform).toBe('')

    handle.cancel()
    expect(root.scrollTop).toBe(420)
    expect(frames.size).toBe(0)
  })
})
