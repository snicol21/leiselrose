import { describe, expect, it, vi } from 'vitest'
import {
  collectRoutePaintTargets,
  recoverStuckRoutePaint,
} from '../../src/lib/route-paint-recovery'

describe('route paint recovery', () => {
  it('collects the inner scroll root, main, and page-enter layer', () => {
    const root = { style: {}, offsetHeight: 10 }
    const main = { style: {}, offsetHeight: 10 }
    const enter = { style: {}, offsetHeight: 10 }
    const scope = {
      querySelector: (selector: string) => {
        if (selector === '[data-scroll-root]') return root
        if (selector === 'main') return main
        if (selector === '.page-enter') return enter
        if (selector === '.site-main') return main
        return null
      },
    }
    expect(collectRoutePaintTargets(scope as unknown as ParentNode)).toEqual([root, main, enter])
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
    vi.unstubAllGlobals()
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
    vi.unstubAllGlobals()
  })
})
