import { afterEach, describe, expect, it, vi } from 'vitest'
import { lockOverlayScroll } from '../../src/lib/overlay-scroll-lock'

describe('overlay scroll lock', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('locks document scroll with an iOS-safe fixed body and restores the offset', () => {
    const classes = new Set<string>()
    const html = {
      classList: {
        add: (name: string) => classes.add(name),
        remove: (name: string) => classes.delete(name),
      },
      style: { overflow: '' },
      scrollTop: 240,
    }
    const body = {
      style: {
        overflow: '',
        position: '',
        top: '',
        left: '',
        right: '',
        width: '',
      },
    }
    const scrollTo = vi.fn()
    vi.stubGlobal('window', { scrollY: 240, scrollTo })
    vi.stubGlobal('document', {
      documentElement: html,
      body,
    })

    const unlock = lockOverlayScroll()
    expect(classes.has('is-overlay-open')).toBe(true)
    expect(html.style.overflow).toBe('hidden')
    expect(body.style.overflow).toBe('hidden')
    expect(body.style.position).toBe('fixed')
    expect(body.style.top).toBe('-240px')
    expect(scrollTo).not.toHaveBeenCalled()
    unlock()
    expect(classes.has('is-overlay-open')).toBe(false)
    expect(body.style.position).toBe('')
    expect(scrollTo).toHaveBeenCalledWith(0, 240)
  })
})
