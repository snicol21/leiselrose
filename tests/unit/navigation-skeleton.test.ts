import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  NAVIGATION_SKELETON_RECOVER_MS,
  NAVIGATION_SKELETON_SHOW_DELAY_MS,
  shouldClearCommittedNavigationSkeleton,
  shouldRevealNavigationSkeleton,
} from '../../src/lib/navigation-skeleton'

const NAV_SKELETON = readFileSync(
  path.join(path.resolve(__dirname, '../..'), 'src/components/NavigationSkeleton.tsx'),
  'utf8',
)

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

  it('ignores same-page hash pops so legal jump links cannot stick the overlay', () => {
    expect(NAV_SKELETON).toContain('isSameDocumentHashChange')
    expect(NAV_SKELETON).toContain('resolveClickedUrl')
    expect(NAV_SKELETON).toContain("window.addEventListener('hashchange', onHashChange)")
    expect(NAV_SKELETON).toContain("document.addEventListener('visibilitychange', onResume)")
    expect(NAV_SKELETON).toContain("window.addEventListener('pageshow', onPageShow as EventListener)")
    expect(NAV_SKELETON).toContain('shouldClearCommittedNavigationSkeleton')
    expect(NAV_SKELETON).not.toContain('new URL(href, window.location.origin)')
  })

  it('clears a leftover skeleton once the destination route has painted', () => {
    expect(
      shouldClearCommittedNavigationSkeleton({
        pendingPath: '/lookbook',
        currentPathname: '/lookbook',
        destinationReady: true,
      }),
    ).toBe(true)
    expect(
      shouldClearCommittedNavigationSkeleton({
        pendingPath: '/lookbook',
        currentPathname: '/lookbook',
        destinationReady: false,
      }),
    ).toBe(false)
    expect(
      shouldClearCommittedNavigationSkeleton({
        pendingPath: '/lookbook',
        currentPathname: '/',
        destinationReady: true,
      }),
    ).toBe(false)
  })
})
