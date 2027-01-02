import { afterEach, describe, expect, it, vi } from 'vitest'
import { chromeLooksUnpinned, healIdleUnpinnedChrome } from '../../src/lib/fixed-chrome'

describe('idle chrome pin reads', () => {
  afterEach(() => {
    document.body.replaceChildren()
    vi.restoreAllMocks()
  })

  it('reads the studio nav once and reports a pin gap past 8px', () => {
    const nav = document.createElement('nav')
    nav.className = 'studio-nav'
    document.body.append(nav)
    const read = vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue({
      bottom: 760,
      top: 696,
      width: 390,
      height: 64,
      left: 0,
      right: 390,
      x: 0,
      y: 696,
      toJSON: () => ({}),
    })
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(844)
    expect(chromeLooksUnpinned(document)).toBe(true)
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('skips idle heal on Studio app shell routes', () => {
    document.documentElement.classList.add('studio-app-shell')
    const healer = document.createElement('div')
    healer.className = 'fixed-chrome-heal'
    document.body.append(healer)
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const result = healIdleUnpinnedChrome(document, 844)
    expect(result).toEqual({ healed: false, resetOffset: false, chrome: 0 })
    expect(scrollTo).not.toHaveBeenCalled()
    document.documentElement.classList.remove('studio-app-shell')
  })

  it('does not restore scroll when a keyboard field is focused', () => {
    const field = document.createElement('input')
    field.type = 'text'
    document.body.append(field)
    field.focus()
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    const result = healIdleUnpinnedChrome(document, 844)
    expect(result).toEqual({ healed: false, resetOffset: false, chrome: 0 })
    expect(scrollTo).not.toHaveBeenCalled()
  })
})
