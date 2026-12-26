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
  it('hides on home, studio tabs, and studio pages that already have an inline back link', () => {
    expect(shouldShowFloatingBack('/')).toBe(false)
    expect(shouldShowFloatingBack('/studio')).toBe(false)
    expect(shouldShowFloatingBack('/studio/activity')).toBe(false)
    expect(shouldShowFloatingBack('/studio/sets')).toBe(false)
    expect(shouldShowFloatingBack('/studio/clients')).toBe(false)
    expect(shouldShowFloatingBack('/studio/admins')).toBe(false)
    expect(shouldShowFloatingBack('/studio/appointments')).toBe(false)
    expect(shouldShowFloatingBack('/studio/sms')).toBe(false)
    expect(shouldShowFloatingBack('/studio/sets/new')).toBe(false)
    expect(shouldShowFloatingBack('/studio/sets/9')).toBe(false)
    expect(shouldShowFloatingBack('/studio/clients/4')).toBe(false)
    expect(shouldShowFloatingBack('/studio/clients/4/preview')).toBe(false)
  })

  it('keeps always-hidden routes hidden even when the session stack has history', () => {
    const stack = ['/', '/lookbook', '/studio']
    expect(shouldShowFloatingBack('/', stack)).toBe(false)
    expect(shouldShowFloatingBack('/studio', stack)).toBe(false)
    expect(shouldShowFloatingBack('/studio/sets', stack)).toBe(false)
    expect(shouldShowFloatingBack('/studio/sets/9', stack)).toBe(false)
    expect(shouldShowFloatingBack('/studio/clients/4/preview', stack)).toBe(false)
  })

  it('hides lookbook and my-nails on a direct landing with no prior in-app history', () => {
    expect(shouldShowFloatingBack('/lookbook')).toBe(false)
    expect(shouldShowFloatingBack('/lookbook', [])).toBe(false)
    expect(shouldShowFloatingBack('/my-nails')).toBe(false)
    expect(shouldShowFloatingBack('/my-nails', [])).toBe(false)
    expect(shouldShowFloatingBack('/lookbook/', ['/lookbook'])).toBe(false)
    expect(shouldShowFloatingBack('/my-nails?from=share', ['/my-nails'])).toBe(false)
  })

  it('shows lookbook and my-nails only after a previous distinct in-app route', () => {
    expect(shouldShowFloatingBack('/lookbook', ['/'])).toBe(true)
    expect(shouldShowFloatingBack('/lookbook', ['/studio'])).toBe(true)
    expect(shouldShowFloatingBack('/my-nails', ['/'])).toBe(true)
    expect(shouldShowFloatingBack('/my-nails', ['/lookbook'])).toBe(true)
    expect(shouldShowFloatingBack('/lookbook?tag=holiday', ['/'])).toBe(true)
  })

  it('always shows nested pages, including a direct landing with an empty stack', () => {
    expect(shouldShowFloatingBack('/lookbook/12')).toBe(true)
    expect(shouldShowFloatingBack('/lookbook/12', [])).toBe(true)
    expect(shouldShowFloatingBack('/sets/12')).toBe(true)
    expect(shouldShowFloatingBack('/sets/12', [])).toBe(true)
    expect(shouldShowFloatingBack('/login')).toBe(true)
    expect(shouldShowFloatingBack('/login', [])).toBe(true)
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
    expect(resolveBackTarget([], '/lookbook/12')).toBe('/lookbook')
    expect(resolveBackTarget([], '/login')).toBe('/')
  })

  it('shows lookbook after navigating in from home, then hides it when back empties the stack', () => {
    let stack: string[] = []
    expect(shouldShowFloatingBack('/', stack)).toBe(false)

    stack = recordNavPush(stack, '/')
    expect(stack).toEqual(['/'])
    expect(shouldShowFloatingBack('/lookbook', stack)).toBe(true)
    expect(resolveBackTarget(stack, '/lookbook')).toBe('/')

    stack = recordNavPop(stack, '/')
    expect(stack).toEqual([])
    expect(shouldShowFloatingBack('/', stack)).toBe(false)
    expect(shouldShowFloatingBack('/lookbook', stack)).toBe(false)
  })

  it('shows my-nails after navigating in from lookbook, then hides it on a later direct landing', () => {
    let stack = recordNavPush([], '/lookbook')
    expect(shouldShowFloatingBack('/my-nails', stack)).toBe(true)
    expect(resolveBackTarget(stack, '/my-nails')).toBe('/lookbook')

    stack = recordNavPop(stack, '/lookbook')
    expect(stack).toEqual([])
    expect(shouldShowFloatingBack('/lookbook', stack)).toBe(false)
    expect(shouldShowFloatingBack('/my-nails', [])).toBe(false)
  })

  it('keeps lookbook visible after returning from a nested set when home is still on the stack', () => {
    let stack = recordNavPush([], '/')
    stack = recordNavPush(stack, '/lookbook')
    expect(shouldShowFloatingBack('/lookbook/12', stack)).toBe(true)
    expect(resolveBackTarget(stack, '/lookbook/12')).toBe('/lookbook')

    stack = recordNavPop(stack, '/lookbook')
    expect(stack).toEqual(['/'])
    expect(shouldShowFloatingBack('/lookbook', stack)).toBe(true)
  })

  it('hides lookbook after returning from a nested set that was opened from a direct landing', () => {
    let stack: string[] = []
    expect(shouldShowFloatingBack('/lookbook', stack)).toBe(false)

    stack = recordNavPush(stack, '/lookbook')
    expect(shouldShowFloatingBack('/sets/12', stack)).toBe(true)
    expect(resolveBackTarget(stack, '/sets/12')).toBe('/lookbook')

    stack = recordNavPop(stack, '/lookbook')
    expect(stack).toEqual([])
    expect(shouldShowFloatingBack('/lookbook', stack)).toBe(false)
  })
})
