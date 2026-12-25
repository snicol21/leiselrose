import { describe, expect, it } from 'vitest'
import {
  canGoBackInApp,
  parentRouteForPath,
  recordNavPop,
  recordNavPush,
  shouldShowFloatingBack,
} from '../../src/lib/floating-back'

describe('floating back visibility', () => {
  it('hides on the home route and shows on every other route', () => {
    expect(shouldShowFloatingBack('/')).toBe(false)
    expect(shouldShowFloatingBack('/lookbook')).toBe(true)
    expect(shouldShowFloatingBack('/lookbook/12')).toBe(true)
    expect(shouldShowFloatingBack('/sets/12')).toBe(true)
    expect(shouldShowFloatingBack('/studio')).toBe(true)
    expect(shouldShowFloatingBack('/studio/sets')).toBe(true)
    expect(shouldShowFloatingBack('/my-nails')).toBe(true)
    expect(shouldShowFloatingBack('/login')).toBe(true)
  })
})

describe('floating back parent routes', () => {
  it('falls back to the logical parent when there is no in-app history', () => {
    expect(parentRouteForPath('/sets/12')).toBe('/lookbook')
    expect(parentRouteForPath('/studio/sets')).toBe('/studio')
    expect(parentRouteForPath('/studio/sets/9')).toBe('/studio')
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
})
