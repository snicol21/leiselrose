import { describe, expect, it } from 'vitest'
import { SCROLL_ROOT_SELECTOR } from '../../src/lib/scroll-root'

describe('scroll root', () => {
  it('exposes a stable selector for the inner mobile scroll container', () => {
    expect(SCROLL_ROOT_SELECTOR).toBe('[data-scroll-root]')
  })
})
