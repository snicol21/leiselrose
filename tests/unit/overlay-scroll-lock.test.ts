import { afterEach, describe, expect, it, vi } from 'vitest'
import { lockOverlayScroll } from '../../src/lib/overlay-scroll-lock'

describe('overlay scroll lock', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('locks the inner scroll root without issuing a scroll', () => {
    const classes = new Set<string>()
    const html = {
      classList: {
        add: (name: string) => classes.add(name),
        remove: (name: string) => classes.delete(name),
      },
      style: { overflow: '' },
    }
    const body = { style: { overflow: '' } }
    const root = { style: { overflow: 'auto' }, scrollTo: vi.fn() }
    vi.stubGlobal('document', {
      documentElement: html,
      body,
      querySelector: () => root,
    })

    const unlock = lockOverlayScroll()
    expect(classes.has('is-overlay-open')).toBe(true)
    expect(root.style.overflow).toBe('hidden')
    expect(root.scrollTo).not.toHaveBeenCalled()
    unlock()
    expect(classes.has('is-overlay-open')).toBe(false)
    expect(root.style.overflow).toBe('auto')
  })
})
