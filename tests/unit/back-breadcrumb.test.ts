import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  canUseHistoryBack,
  parentRouteForPath,
  pathFromReferrer,
  previousPathFor,
  rememberPathVisit,
  resolveBackHref,
} from '../../src/lib/back-breadcrumb'
import { lookbookListHref } from '../../src/lib/lookbook-filters'

const ROOT = path.resolve(__dirname, '../..')
const LAYOUT = readFileSync(path.join(ROOT, 'src/app/(frontend)/layout.tsx'), 'utf8')
const PATH_MEMORY = readFileSync(path.join(ROOT, 'src/components/BackBreadcrumbPathMemory.tsx'), 'utf8')
const FLOATING_BACK = readFileSync(path.join(ROOT, 'src/components/FloatingBack.tsx'), 'utf8')
const NAV_SKELETON = readFileSync(path.join(ROOT, 'src/components/NavigationSkeleton.tsx'), 'utf8')

describe('history back decision', () => {
  it('uses history only for same-origin referrers with more than one entry', () => {
    expect(
      canUseHistoryBack({
        referrer: 'https://leiselrose.com/lookbook',
        origin: 'https://leiselrose.com',
        historyLength: 3,
      }),
    ).toBe(true)
    expect(
      canUseHistoryBack({
        referrer: 'https://leiselrose.com/lookbook',
        origin: 'https://leiselrose.com',
        historyLength: 1,
      }),
    ).toBe(false)
    expect(
      canUseHistoryBack({
        referrer: 'https://instagram.com/p/abc',
        origin: 'https://leiselrose.com',
        historyLength: 4,
      }),
    ).toBe(false)
    expect(
      canUseHistoryBack({
        referrer: '',
        origin: 'https://leiselrose.com',
        historyLength: 2,
      }),
    ).toBe(false)
  })

  it('reads a same-origin referrer path and ignores other origins', () => {
    expect(pathFromReferrer('https://leiselrose.com/my-nails', 'https://leiselrose.com')).toBe('/my-nails')
    expect(pathFromReferrer('https://example.com/my-nails', 'https://leiselrose.com')).toBe(null)
  })
})

describe('back fallbacks', () => {
  it('falls back to the deterministic parent when a page is opened directly', () => {
    expect(parentRouteForPath('/lookbook/12')).toBe('/lookbook')
    expect(parentRouteForPath('/sets/12')).toBe('/lookbook')
    expect(parentRouteForPath('/sets/12', '/my-nails')).toBe('/my-nails')
    expect(parentRouteForPath('/studio/sets/9')).toBe('/studio/sets')
    expect(parentRouteForPath('/studio/clients/4')).toBe('/studio/clients')
    expect(parentRouteForPath('/studio/clients/4/preview')).toBe('/studio/clients/4')
    expect(parentRouteForPath('/login')).toBe('/')
    expect(parentRouteForPath('/legal')).toBe('/')
    expect(parentRouteForPath('/privacy')).toBe('/')
    expect(parentRouteForPath('/terms')).toBe('/')
    expect(parentRouteForPath('/sms-policy')).toBe('/')
  })

  it('keeps filtered lookbook query on the set detail back fallback', () => {
    expect(lookbookListHref('?shape=Almond&tag=chrome')).toBe('/lookbook?shape=Almond&tag=chrome')
    expect(lookbookListHref('')).toBe('/lookbook')
    expect(
      resolveBackHref({
        pathname: '/lookbook/12',
        fallbackHref: '/lookbook',
        lookbookQuery: '?shape=Almond&tag=chrome',
      }),
    ).toBe('/lookbook?shape=Almond&tag=chrome')
  })

  it('always resolves Back to a deterministic parent href, including saved Lookbook filters', () => {
    expect(
      resolveBackHref({
        pathname: '/studio/sets/9',
        fallbackHref: '/studio/sets',
        modelFallbackHref: '/studio/sets',
      }),
    ).toBe('/studio/sets')
    expect(resolveBackHref({ pathname: '/studio/clients/4/preview' })).toBe('/studio/clients/4')
    expect(resolveBackHref({ pathname: '/login' })).toBe('/')
  })
})

describe('in-app path memory', () => {
  it('remembers the previous distinct path for floating back parents', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
    }
    expect(rememberPathVisit(storage, '/my-nails')).toBe(null)
    expect(rememberPathVisit(storage, '/sets/12')).toBe('/my-nails')
    expect(rememberPathVisit(storage, '/sets/12')).toBe('/my-nails')
    expect(previousPathFor(storage, '/sets/12', '', 'https://leiselrose.com')).toBe('/my-nails')
  })

  it('keeps the shared path-memory tracker for the floating back button', () => {
    expect(LAYOUT).toContain('<BackBreadcrumbPathMemory />')
    expect(LAYOUT).toContain('<FloatingBack />')
    expect(LAYOUT).not.toContain('BackBreadcrumbBar')
    expect(PATH_MEMORY).toContain('rememberPathVisit(window.sessionStorage, pathname)')
    expect(PATH_MEMORY).toContain("window.dispatchEvent(new Event('lr-back-breadcrumb-path'))")
    expect(PATH_MEMORY).not.toContain('back-breadcrumb-bar')
    expect(FLOATING_BACK).toContain("const PATH_EVENT = 'lr-back-breadcrumb-path'")
    expect(FLOATING_BACK).toContain('readFloatingBackPreviousPath')
    expect(FLOATING_BACK).toContain('router.back()')
    expect(PATH_MEMORY).not.toContain('\u2014')
  })
})

describe('reliable back activation', () => {
  it('does not hide the tapped page during the click that starts navigation', () => {
    expect(NAV_SKELETON).toContain('NAVIGATION_SKELETON_SHOW_DELAY_MS')
    expect(NAV_SKELETON).toContain('schedulePending')
    expect(NAV_SKELETON).toContain('destinationReady(nextPath)')
    expect(NAV_SKELETON).not.toMatch(
      /nextHost\?\.classList\.add\('is-route-pending'\)\s*\n\s*setHost\(nextHost\)\s*\n\s*setPendingPath\(next\.pathname\)/,
    )
    expect(NAV_SKELETON).not.toContain('\u2014')
  })
})
