import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  LOGIN_SKELETON_RECOVER_MS,
  NAVIGATION_SKELETON_RECOVER_MS,
  NAVIGATION_SKELETON_SHOW_DELAY_MS,
  isRouteDestinationReady,
  navigationSkeletonRecoverMs,
  shouldClearCommittedNavigationSkeleton,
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

  it('chooses the skeleton from the destination path and keeps one owner', () => {
    expect(NAV_SKELETON).toContain('skeletonKindForPath(pendingPath)')
    expect(NAV_SKELETON).toContain('destinationReady(nextPath)')
    expect(NAV_SKELETON).toContain("document.querySelector('.site-main')")
    expect(NAV_SKELETON).not.toContain('pendingHost(nextPath)')
    const hold = readFileSync(
      path.join(path.resolve(__dirname, '../..'), 'src/components/LoadingHold.tsx'),
      'utf8',
    )
    expect(hold).not.toContain('.route-pending-skeleton')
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

  it('treats a Lookbook suspense fallback as arrived once the page heading is present', () => {
    const scope = {
      querySelector(selector: string) {
        if (selector === '.page-enter') {
          return {
            textContent: 'Public lookbook Finished sets',
            querySelector(inner: string) {
              if (inner === '.rose-loader') return null
              if (inner === 'h1') return { textContent: 'Finished sets' }
              return null
            },
          }
        }
        return null
      },
    }
    expect(isRouteDestinationReady(scope as unknown as ParentNode)).toBe(true)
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

  it('clears a login skeleton after a signed-in redirect lands off /login', () => {
    expect(LOGIN_SKELETON_RECOVER_MS).toBe(2000)
    expect(navigationSkeletonRecoverMs('/login')).toBe(LOGIN_SKELETON_RECOVER_MS)
    expect(navigationSkeletonRecoverMs('/lookbook')).toBe(NAVIGATION_SKELETON_RECOVER_MS)
    expect(
      shouldClearCommittedNavigationSkeleton({
        pendingPath: '/login',
        currentPathname: '/studio',
        destinationReady: true,
        originPathname: '/studio',
        pendingForMs: 400,
      }),
    ).toBe(false)
    expect(
      shouldClearCommittedNavigationSkeleton({
        pendingPath: '/login',
        currentPathname: '/studio',
        destinationReady: true,
        originPathname: '/lookbook',
        pendingForMs: 400,
      }),
    ).toBe(true)
    expect(
      shouldClearCommittedNavigationSkeleton({
        pendingPath: '/login',
        currentPathname: '/studio',
        destinationReady: true,
        originPathname: '/studio',
        pendingForMs: LOGIN_SKELETON_RECOVER_MS,
      }),
    ).toBe(true)
    expect(NAV_SKELETON).toContain('navigationSkeletonRecoverMs(pendingPath)')
  })
})

