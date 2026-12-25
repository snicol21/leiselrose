import { describe, expect, it } from 'vitest'
import {
  routeKey,
  shouldFinishRouteProgress,
  shouldStartRouteProgress,
  type RouteClickIntent,
} from '../../src/lib/route-progress'

const origin = 'https://leiselrose.com'

function intent(overrides: Partial<RouteClickIntent> = {}): RouteClickIntent {
  return {
    href: '/lookbook',
    currentUrl: `${origin}/`,
    origin,
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    defaultPrevented: false,
    target: null,
    download: false,
    ...overrides,
  }
}

describe('route progress trigger', () => {
  it('starts for internal links that change pathname or search', () => {
    expect(shouldStartRouteProgress(intent({ href: '/lookbook' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/lookbook/12' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/sets/12' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/my-nails' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/studio/sets' }))).toBe(true)
    expect(shouldStartRouteProgress(intent({ href: '/login' }))).toBe(true)
    expect(
      shouldStartRouteProgress(
        intent({ href: '/lookbook?tag=holiday', currentUrl: `${origin}/lookbook` }),
      ),
    ).toBe(true)
  })

  it('ignores external, blank, download, hash, and modified clicks', () => {
    expect(shouldStartRouteProgress(intent({ href: 'https://snicol.com/' }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '/lookbook', target: '_blank' }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '/lookbook', download: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '#top' }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: '/#lookbook' }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ metaKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ ctrlKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ shiftKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ altKey: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ button: 1 }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ defaultPrevented: true }))).toBe(false)
    expect(shouldStartRouteProgress(intent({ href: 'mailto:hello@leiselrose.com' }))).toBe(false)
  })

  it('does not start when the link matches the current pathname and search', () => {
    expect(
      shouldStartRouteProgress(intent({ href: '/lookbook', currentUrl: `${origin}/lookbook` })),
    ).toBe(false)
    expect(
      shouldStartRouteProgress(
        intent({ href: '/lookbook?tag=holiday', currentUrl: `${origin}/lookbook?tag=holiday` }),
      ),
    ).toBe(false)
    expect(routeKey('/lookbook', 'tag=holiday')).toBe('/lookbook?tag=holiday')
    expect(routeKey('/lookbook', '?tag=holiday')).toBe('/lookbook?tag=holiday')
  })
})

describe('route progress completion', () => {
  it('finishes once the committed route leaves the start key', () => {
    expect(shouldFinishRouteProgress('/', '/lookbook')).toBe(true)
    expect(shouldFinishRouteProgress('/lookbook', '/lookbook?tag=holiday')).toBe(true)
    expect(shouldFinishRouteProgress('/studio', '/studio/sets')).toBe(true)
  })

  it('stays loading while the committed route still matches the start key', () => {
    expect(shouldFinishRouteProgress('/lookbook', '/lookbook')).toBe(false)
    expect(shouldFinishRouteProgress(null, '/lookbook')).toBe(false)
  })
})
