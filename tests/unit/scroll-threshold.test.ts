import { describe, expect, it } from 'vitest'
import { subscribeScrollThreshold } from '../../src/lib/scroll-threshold'

describe('scroll threshold subscription', () => {
  it('exports a threshold helper for compositor-only header and back-to-top toggles', () => {
    expect(typeof subscribeScrollThreshold).toBe('function')
  })
})
