import { describe, expect, it } from 'vitest'
import {
  LOADING_MIN_VISIBLE_MS,
  LOADING_SHOW_DELAY_MS,
  remainingMinVisibleMs,
  shouldRevealLoading,
} from '../../src/lib/delayed-loading'

describe('delayed loading', () => {
  it('uses a shared show delay and minimum visible time', () => {
    expect(LOADING_SHOW_DELAY_MS).toBeGreaterThanOrEqual(250)
    expect(LOADING_SHOW_DELAY_MS).toBeLessThanOrEqual(400)
    expect(LOADING_MIN_VISIBLE_MS).toBeGreaterThanOrEqual(600)
    expect(LOADING_MIN_VISIBLE_MS).toBeLessThanOrEqual(800)
  })

  it('keeps a shown loader up for the remaining minimum time', () => {
    expect(shouldRevealLoading(LOADING_SHOW_DELAY_MS - 1)).toBe(false)
    expect(shouldRevealLoading(LOADING_SHOW_DELAY_MS)).toBe(true)
    expect(remainingMinVisibleMs(null, 1000)).toBe(0)
    expect(remainingMinVisibleMs(1000, 1200)).toBe(LOADING_MIN_VISIBLE_MS - 200)
    expect(remainingMinVisibleMs(1000, 1000 + LOADING_MIN_VISIBLE_MS)).toBe(0)
  })
})
