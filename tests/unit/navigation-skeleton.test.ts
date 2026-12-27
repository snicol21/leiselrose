import { describe, expect, it } from 'vitest'
import {
  NAVIGATION_SKELETON_RECOVER_MS,
  NAVIGATION_SKELETON_SHOW_DELAY_MS,
  shouldRevealNavigationSkeleton,
} from '../../src/lib/navigation-skeleton'

describe('navigation skeleton click safety', () => {
  it('waits until after the tap before covering the current page', () => {
    expect(NAVIGATION_SKELETON_SHOW_DELAY_MS).toBeGreaterThanOrEqual(180)
    expect(NAVIGATION_SKELETON_RECOVER_MS).toBeGreaterThan(NAVIGATION_SKELETON_SHOW_DELAY_MS)
  })

  it('reveals the skeleton only when the tap did not already leave the page', () => {
    expect(
      shouldRevealNavigationSkeleton({
        startHref: 'https://leiselrose.com/lookbook/12',
        currentHref: 'https://leiselrose.com/lookbook/12',
      }),
    ).toBe(true)
    expect(
      shouldRevealNavigationSkeleton({
        startHref: 'https://leiselrose.com/lookbook/12',
        currentHref: 'https://leiselrose.com/lookbook',
      }),
    ).toBe(false)
    expect(
      shouldRevealNavigationSkeleton({
        startHref: 'https://leiselrose.com/studio/sets',
        currentHref: 'https://leiselrose.com/studio/sets/9',
      }),
    ).toBe(false)
  })
})
