import { describe, expect, it } from 'vitest'
import {
  canGoBackInApp,
  parentRouteForPath,
  previousDistinctPath,
  recordNavPop,
  recordNavPush,
  resolveBackTarget,
  sanitizeNavStack,
  shouldShowFloatingBack,
} from '../../src/lib/floating-back'

describe('floating back visibility', () => {
  it('hides on top-level destinations and peer tabs', () => {
    expect(shouldShowFloatingBack('/')).toBe(false)
    expect(shouldShowFloatingBack('/lookbook')).toBe(false)
    expect(shouldShowFloatingBack('/my-nails')).toBe(false)
    expect(shouldShowFloatingBack('/studio')).toBe(false)
    expect(shouldShowFloatingBack('/studio/activity')).toBe(false)
    expect(shouldShowFloatingBack('/studio/sets')).toBe(false)
    expect(shouldShowFloatingBack('/studio/clients')).toBe(false)
    expect(shouldShowFloatingBack('/studio/admins')).toBe(false)
    expect(shouldShowFloatingBack('/studio/appointments')).toBe(false)
    expect(shouldShowFloatingBack('/studio/sms')).toBe(false)
  })

  it('shows on drill-down, detail, and child routes', () => {
    expect(shouldShowFloatingBack('/lookbook/12')).toBe(true)
    expect(shouldShowFloatingBack('/sets/12')).toBe(true)
    expect(shouldShowFloatingBack('/login')).toBe(true)
    expect(shouldShowFloatingBack('/studio/sets/new')).toBe(false)
    expect(shouldShowFloatingBack('/studio/sets/9')).toBe(false)
    expect(shouldShowFloatingBack('/studio/clients/4')).toBe(false)
    expect(shouldShowFloatingBack('/studio/clients/4/preview')).toBe(false)
    expect(shouldShowFloatingBack('/receipt/abc')).toBe(true)
  })
})

describe('floating back parent routes', () => {
  it('falls back to the logical parent when there is no in-app history', () => {
    expect(parentRouteForPath('/sets/12')).toBe('/lookbook')
    expect(parentRouteForPath('/lookbook/12')).toBe('/lookbook')
    expect(parentRouteForPath('/studio/sets')).toBe('/studio')
    expect(parentRouteForPath('/studio/sets/new')).toBe('/studio/sets')
    expect(parentRouteForPath('/studio/sets/9')).toBe('/studio/sets')
    expect(parentRouteForPath('/studio/clients/4')).toBe('/studio/clients')
    expect(parentRouteForPath('/studio/clients/4/preview')).toBe('/studio/clients/4')
    expect(parentRouteForPath('/studio')).toBe('/')
    expect(parentRouteForPath('/lookbook')).toBe('/')
    expect(parentRouteForPath('/my-nails')).toBe('/')
    expect(parentRouteForPath('/login')).toBe('/')
    expect(parentRouteForPath('/receipt/abc')).toBe('/')
    expect(parentRouteForPath('/')).toBe('/')
  })
})

describe('floating back in-app history', () => {
  it('uses history only after an in-app navigation is recorded', () => {
    expect(canGoBackInApp([])).toBe(false)
    const afterLookbook = recordNavPush([], '/')
    expect(canGoBackInApp(afterLookbook)).toBe(true)
    expect(recordNavPop(afterLookbook, '/')).toEqual([])
  })

  it('never stores consecutive identical paths, including query-only repeats', () => {
    expect(recordNavPush(['/lookbook'], '/lookbook')).toEqual(['/lookbook'])
    expect(recordNavPush(['/lookbook'], '/lookbook?tag=holiday')).toEqual(['/lookbook'])
    expect(sanitizeNavStack(['/studio', '/studio/sets/9', '/studio/sets/9'], '/studio/sets/9')).toEqual([
      '/studio',
    ])
  })

  it('resolves a distinct previous path or the parent so the first tap always leaves', () => {
    expect(previousDistinctPath(['/', '/lookbook'], '/sets/12')).toBe('/lookbook')
    expect(resolveBackTarget(['/', '/lookbook'], '/sets/12')).toBe('/lookbook')
    expect(resolveBackTarget(['/sets/12'], '/sets/12')).toBe('/lookbook')
    expect(resolveBackTarget([], '/studio/sets/9')).toBe('/studio/sets')
    expect(resolveBackTarget(['/studio/clients/4'], '/studio/clients/4/preview')).toBe('/studio/clients/4')
  })
})
