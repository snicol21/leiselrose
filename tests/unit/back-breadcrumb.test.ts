import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  applyLookbookReturnHref,
  backBreadcrumbForPath,
  canUseHistoryBack,
  parentRouteForPath,
  pathFromReferrer,
  previousPathFor,
  rememberPathVisit,
  resolveBackHref,
  shouldShowBackBreadcrumb,
} from '../../src/lib/back-breadcrumb'
import { lookbookListHref } from '../../src/lib/lookbook-filters'

const ROOT = path.resolve(__dirname, '../..')
const BACK_BAR = readFileSync(path.join(ROOT, 'src/components/BackBreadcrumbBar.tsx'), 'utf8')
const BACK_CSS = readFileSync(path.join(ROOT, 'src/components/back-breadcrumb.css'), 'utf8')
const NAV_SKELETON = readFileSync(path.join(ROOT, 'src/components/NavigationSkeleton.tsx'), 'utf8')

describe('back breadcrumb visibility', () => {
  it('hides the bar on top-level client and studio tabs', () => {
    expect(shouldShowBackBreadcrumb('/')).toBe(false)
    expect(shouldShowBackBreadcrumb('/lookbook')).toBe(false)
    expect(shouldShowBackBreadcrumb('/my-nails')).toBe(false)
    expect(shouldShowBackBreadcrumb('/studio')).toBe(false)
    expect(shouldShowBackBreadcrumb('/studio/sets')).toBe(false)
    expect(shouldShowBackBreadcrumb('/studio/clients')).toBe(false)
    expect(shouldShowBackBreadcrumb('/studio/activity')).toBe(false)
    expect(shouldShowBackBreadcrumb('/studio/admins')).toBe(false)
    expect(shouldShowBackBreadcrumb('/studio/appointments')).toBe(false)
    expect(shouldShowBackBreadcrumb('/studio/sms')).toBe(false)
  })

  it('shows the bar on client, share, and studio sub-pages', () => {
    expect(shouldShowBackBreadcrumb('/lookbook/12')).toBe(true)
    expect(shouldShowBackBreadcrumb('/sets/12')).toBe(true)
    expect(shouldShowBackBreadcrumb('/my-nails/12')).toBe(true)
    expect(shouldShowBackBreadcrumb('/login')).toBe(true)
    expect(shouldShowBackBreadcrumb('/legal')).toBe(true)
    expect(shouldShowBackBreadcrumb('/refer/ab23cd34')).toBe(true)
    expect(shouldShowBackBreadcrumb('/receipt/abc')).toBe(true)
    expect(shouldShowBackBreadcrumb('/studio/sets/new')).toBe(true)
    expect(shouldShowBackBreadcrumb('/studio/sets/9')).toBe(true)
    expect(shouldShowBackBreadcrumb('/studio/clients/new')).toBe(true)
    expect(shouldShowBackBreadcrumb('/studio/clients/4')).toBe(true)
    expect(shouldShowBackBreadcrumb('/studio/clients/4/preview')).toBe(true)
    expect(shouldShowBackBreadcrumb('/studio/appointments/new')).toBe(true)
    expect(shouldShowBackBreadcrumb('/studio/appointments/8')).toBe(true)
  })
})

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

describe('breadcrumb trails and fallbacks', () => {
  it('builds lookbook, sets, clients, and my nails trails', () => {
    expect(backBreadcrumbForPath('/lookbook/12', 'Christmas Storybook')?.crumbs.map((crumb) => crumb.label)).toEqual([
      'Lookbook',
      'Christmas Storybook',
    ])
    expect(backBreadcrumbForPath('/sets/12', 'Christmas Storybook')?.crumbs.map((crumb) => crumb.label)).toEqual([
      'Sets',
      'Christmas Storybook',
    ])
    expect(
      backBreadcrumbForPath('/sets/12', 'Christmas Storybook', '/my-nails')?.crumbs.map((crumb) => crumb.label),
    ).toEqual(['My Nails', 'Christmas Storybook'])
    expect(backBreadcrumbForPath('/studio/clients/4', 'Kiera Nicol')?.crumbs.map((crumb) => crumb.label)).toEqual([
      'Clients',
      'Kiera Nicol',
    ])
    expect(backBreadcrumbForPath('/studio/sets/9', 'Christmas Storybook')?.fallbackHref).toBe('/studio/sets')
    expect(backBreadcrumbForPath('/studio/sets/new')?.crumbs.map((crumb) => crumb.label)).toEqual(['Sets', 'New set'])
    expect(backBreadcrumbForPath('/legal', 'Legal')?.crumbs.map((crumb) => crumb.label)).toEqual(['Home', 'Legal'])
  })

  it('falls back to the deterministic parent when a page is opened directly', () => {
    expect(parentRouteForPath('/lookbook/12')).toBe('/lookbook')
    expect(parentRouteForPath('/sets/12')).toBe('/lookbook')
    expect(parentRouteForPath('/sets/12', '/my-nails')).toBe('/my-nails')
    expect(parentRouteForPath('/studio/sets/9')).toBe('/studio/sets')
    expect(parentRouteForPath('/studio/clients/4')).toBe('/studio/clients')
    expect(parentRouteForPath('/studio/clients/4/preview')).toBe('/studio/clients/4')
    expect(parentRouteForPath('/login')).toBe('/')
    expect(parentRouteForPath('/legal')).toBe('/')
  })

  it('returns no model for top-level tabs', () => {
    expect(backBreadcrumbForPath('/lookbook', 'Lookbook')).toBe(null)
    expect(backBreadcrumbForPath('/studio/sets')).toBe(null)
  })

  it('keeps filtered lookbook query on the set detail breadcrumb and back fallback', () => {
    const model = backBreadcrumbForPath('/lookbook/12', 'Holiday Chrome')
    expect(model?.crumbs[0]?.href).toBe('/lookbook')
    expect(model?.fallbackHref).toBe('/lookbook')

    const filtered = applyLookbookReturnHref(model!, '/lookbook/12', '?shape=Almond&tag=chrome')
    expect(filtered.crumbs[0]).toEqual({
      label: 'Lookbook',
      href: '/lookbook?shape=Almond&tag=chrome',
    })
    expect(filtered.fallbackHref).toBe('/lookbook?shape=Almond&tag=chrome')
    expect(lookbookListHref('?shape=Almond&tag=chrome')).toBe('/lookbook?shape=Almond&tag=chrome')
    expect(lookbookListHref('')).toBe('/lookbook')
  })

  it('always resolves Back to a deterministic parent href, including saved Lookbook filters', () => {
    expect(
      resolveBackHref({
        pathname: '/lookbook/12',
        fallbackHref: '/lookbook',
        lookbookQuery: '?shape=Almond&tag=chrome',
      }),
    ).toBe('/lookbook?shape=Almond&tag=chrome')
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

  it('does not rewrite non-lookbook breadcrumbs with a saved lookbook query', () => {
    const model = backBreadcrumbForPath('/sets/12', 'Holiday Chrome')
    expect(applyLookbookReturnHref(model!, '/sets/12', '?shape=Almond').crumbs[0]?.href).toBe('/lookbook')
  })
})

describe('in-app path memory', () => {
  it('remembers the previous distinct path for breadcrumb parents', () => {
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
})

describe('reliable back and breadcrumb activation', () => {
  it('renders Back as a parent link instead of history.back()', () => {
    expect(BACK_BAR).toContain('href={resolvedFallback}')
    expect(BACK_BAR).toContain('resolveBackHref')
    expect(BACK_BAR).toContain('<Link href={crumb.href}>{crumb.label}</Link>')
    expect(BACK_BAR).not.toContain('router.back()')
    expect(BACK_BAR).not.toContain('canUseHistoryBack')
    expect(BACK_BAR).not.toContain('\u2014')
  })

  it('keeps breadcrumb controls as active tap targets', () => {
    expect(BACK_CSS).toContain('pointer-events: auto;')
    expect(BACK_CSS).toContain('touch-action: manipulation;')
    expect(BACK_CSS).toMatch(/\.back-breadcrumb-trail a \{[\s\S]*?min-height: 44px;/)
    expect(BACK_CSS).toContain(".back-breadcrumb-bar[aria-hidden='true']")
  })

  it('does not hide the tapped page during the click that starts navigation', () => {
    expect(NAV_SKELETON).toContain('NAVIGATION_SKELETON_SHOW_DELAY_MS')
    expect(NAV_SKELETON).toContain('schedulePending')
    expect(NAV_SKELETON).toContain('shouldRevealNavigationSkeleton')
    expect(NAV_SKELETON).not.toMatch(
      /nextHost\?\.classList\.add\('is-route-pending'\)\s*\n\s*setHost\(nextHost\)\s*\n\s*setPendingPath\(next\.pathname\)/,
    )
    expect(NAV_SKELETON).not.toContain('\u2014')
  })
})
