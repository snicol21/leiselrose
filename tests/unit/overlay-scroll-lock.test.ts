import { afterEach, describe, expect, it, vi } from 'vitest'
import { lockOverlayScroll } from '../../src/lib/overlay-scroll-lock'

describe('overlay scroll lock', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('locks document scroll with an iOS-safe fixed body and restores the offset', () => {
    const classes = new Set<string>()
    const props = new Map<string, string>()
    const html = {
      classList: {
        add: (name: string) => classes.add(name),
        remove: (name: string) => classes.delete(name),
        contains: (name: string) => classes.has(name),
      },
      style: {
        overflow: '',
        setProperty: (name: string, value: string) => props.set(name, value),
      },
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
    vi.stubGlobal('window', { scrollY: 240, scrollTo, location: { pathname: '/lookbook' } })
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
    expect(props.get('--safe-area-bottom')).toBe('0px')
    expect(scrollTo).not.toHaveBeenCalled()
    unlock()
    expect(classes.has('is-overlay-open')).toBe(false)
    expect(body.style.position).toBe('')
    expect(scrollTo).toHaveBeenCalledWith(0, 240)
  })

  it('does not restore the locked offset after navigation', () => {
    const classes = new Set<string>()
    const html = {
      classList: {
        add: (name: string) => classes.add(name),
        remove: (name: string) => classes.delete(name),
        contains: (name: string) => classes.has(name),
      },
      style: {
        overflow: '',
        setProperty: () => undefined,
      },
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
    const location = { pathname: '/lookbook' }
    vi.stubGlobal('window', { scrollY: 240, scrollTo, location })
    vi.stubGlobal('document', {
      documentElement: html,
      body,
    })

    const unlock = lockOverlayScroll()
    location.pathname = '/studio'
    unlock()
    expect(scrollTo).toHaveBeenCalledWith(0, 0)
    expect(scrollTo).not.toHaveBeenCalledWith(0, 240)
  })
})

