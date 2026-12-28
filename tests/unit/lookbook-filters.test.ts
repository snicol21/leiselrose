import { describe, expect, it } from 'vitest'
import {
  availableLookbookFilterOptions,
  filterLookbookSets,
  hasActiveLookbookFilters,
  lookbookBreadcrumbOverrideHref,
  lookbookFilterPills,
  lookbookFiltersFromSearchParams,
  lookbookListHref,
  lookbookPanelFilterCount,
  lookbookSelectedColors,
  parseLookbookColors,
  withLookbookColors,
  withoutLookbookColor,
  decodeLookbookQueryCookieValue,
  lookbookQueryCookieHeader,
  readLookbookQueryCookie,
  lookbookSearchParams,
  isLookbookMostLoved,
  lookbookSetCountLabel,
  readLookbookQuery,
  rememberLookbookQuery,
  seasonalLookbookSets,
  withoutLookbookFilter,
} from '../../src/lib/lookbook-filters'
import type { PublicLookbookSet } from '../../src/lib/privacy'

const sets: PublicLookbookSet[] = [
  {
    id: '1',
    title: 'Holiday Chrome',
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: ['peachy'],
    vibeTags: ['glossy'],
    tags: ['christmas', 'chrome'],
    completedAt: '2026-12-20T00:00:00.000Z',
    leiselsPick: true,
    photos: [{ url: '/demo.png', alt: 'Holiday set' }],
  },
  {
    id: '2',
    title: 'Everyday Square',
    shape: 'Square',
    length: 'Short',
    technique: 'Gel Polish',
    colorTags: ['milky'],
    vibeTags: ['clean'],
    tags: ['minimal'],
    completedAt: '2026-12-10T00:00:00.000Z',
    leiselsPick: false,
    photos: [{ url: '/demo-2.png', alt: 'Everyday set' }],
  },
]

describe('lookbook filters', () => {
  it('filters instantly by studio tag, pick, and search', () => {
    expect(filterLookbookSets(sets, { tag: 'christmas' }).map((set) => set.id)).toEqual(['1'])
    expect(filterLookbookSets(sets, { pick: '1' }).map((set) => set.id)).toEqual(['1'])
    expect(filterLookbookSets(sets, { q: 'square' }).map((set) => set.id)).toEqual(['2'])
    expect(hasActiveLookbookFilters({ tag: 'christmas' })).toBe(true)
    expect(hasActiveLookbookFilters({})).toBe(false)
  })

  it('keeps Most loved as a lookbook sort query without treating it as a filter', () => {
    expect(lookbookSearchParams({ sort: 'loved' })).toBe('?sort=loved')
    expect(lookbookFiltersFromSearchParams(new URLSearchParams('sort=loved')).sort).toBe('loved')
    expect(isLookbookMostLoved({ sort: 'loved' })).toBe(true)
    expect(hasActiveLookbookFilters({ sort: 'loved' })).toBe(false)
  })

  it('surfaces seasonal sets and hides the shelf when none are tagged', () => {
    expect(seasonalLookbookSets(sets).map((set) => set.id)).toEqual(['1'])
    expect(seasonalLookbookSets([sets[1]])).toEqual([])
  })

  it('only offers filter options that still match the other active filters', () => {
    const open = availableLookbookFilterOptions(sets, {}, ['milky', 'peachy', 'ghost'])
    expect(open.shapes).toEqual(['Almond', 'Square'])
    expect(open.lengths).toEqual(['Short', 'Medium'])
    expect(open.techniques).toEqual(['Gel-X', 'Gel Polish'])
    expect(open.tags).toEqual(['christmas', 'chrome', 'minimal'])
    expect(open.colorTags).toEqual(['milky', 'peachy'])
    expect(open.vibeTags).toEqual(['glossy', 'clean'])

    const almond = availableLookbookFilterOptions(sets, { shape: 'Almond' }, ['milky', 'peachy'])
    expect(almond.shapes).toEqual(['Almond', 'Square'])
    expect(almond.lengths).toEqual(['Medium'])
    expect(almond.techniques).toEqual(['Gel-X'])
    expect(almond.tags).toEqual(['christmas', 'chrome'])
    expect(almond.colorTags).toEqual(['peachy'])

    const stranded = availableLookbookFilterOptions(sets, { shape: 'Almond', length: 'Short' }, ['milky', 'peachy'])
    expect(stranded.lengths).toContain('Short')
    expect(stranded.shapes).toContain('Almond')
  })

  it('keeps filter choices available when search matches nothing', () => {
    const emptySearch = availableLookbookFilterOptions(sets, { q: 'zzzz-no-match' }, ['milky', 'peachy'])
    expect(emptySearch.shapes).toEqual(['Almond', 'Square'])
    expect(emptySearch.lengths).toEqual(['Short', 'Medium'])
    expect(emptySearch.techniques).toEqual(['Gel-X', 'Gel Polish'])
    expect(emptySearch.tags).toEqual(['christmas', 'chrome', 'minimal'])
    expect(emptySearch.colorTags).toEqual(['milky', 'peachy'])
  })

  it('counts only non-search filters for the Filters badge', () => {
    expect(lookbookPanelFilterCount({})).toBe(0)
    expect(lookbookPanelFilterCount({ q: 'chrome' })).toBe(0)
    expect(lookbookPanelFilterCount({ shape: 'Almond', tag: 'chrome' })).toBe(2)
    expect(lookbookPanelFilterCount({ color: 'peachy,milky' })).toBe(0)
    expect(lookbookPanelFilterCount({ tag: 'peachy' })).toBe(0)
    expect(
      lookbookPanelFilterCount({
        q: 'cherry',
        shape: 'Almond',
        length: 'Medium',
        technique: 'Gel-X',
        tag: 'chrome',
        pick: '1',
      }),
    ).toBe(5)
  })

  it('builds removable pill descriptors for active filters', () => {
    expect(lookbookFilterPills({})).toEqual([])
    expect(
      lookbookFilterPills({
        q: 'cherry',
        shape: 'Almond',
        tag: 'chrome',
        pick: '1',
      }),
    ).toEqual([
      { key: 'q', label: 'cherry' },
      { key: 'shape', label: 'Almond' },
      { key: 'tag', label: 'Chrome' },
      { key: 'pick', label: "Leisel's Pick" },
    ])
    expect(withoutLookbookFilter({ shape: 'Almond', tag: 'chrome' }, 'shape')).toEqual({
      shape: undefined,
      tag: 'chrome',
    })
  })

  it('labels the compact set count for filtered and unfiltered views', () => {
    expect(lookbookSetCountLabel(75, 75, false)).toBe('75 sets')
    expect(lookbookSetCountLabel(1, 1, false)).toBe('1 set')
    expect(lookbookSetCountLabel(12, 75, true)).toBe('12 of 75 sets')
  })

  it('reads filters from the URL and does not invent them from empty params', () => {
    expect(lookbookFiltersFromSearchParams(new URLSearchParams())).toEqual({
      q: undefined,
      shape: undefined,
      length: undefined,
      technique: undefined,
      tag: undefined,
      color: undefined,
      pick: undefined,
    })
    expect(
      lookbookFiltersFromSearchParams(new URLSearchParams('q=cherry&shape=Almond&pick=1')),
    ).toEqual({
      q: 'cherry',
      shape: 'Almond',
      length: undefined,
      technique: undefined,
      tag: undefined,
      color: undefined,
      pick: '1',
    })
  })

  it('filters by one or more published colors and keeps legacy color tag URLs working', () => {
    expect(parseLookbookColors('peachy, milky, peachy')).toEqual(['peachy', 'milky'])
    expect(filterLookbookSets(sets, { color: 'peachy,milky' }).map((set) => set.id)).toEqual(['1', '2'])
    expect(filterLookbookSets(sets, { color: 'peachy' }).map((set) => set.id)).toEqual(['1'])
    expect(filterLookbookSets(sets, { tag: 'peachy' }).map((set) => set.id)).toEqual(['1'])
    expect(lookbookSelectedColors({ tag: 'peachy' }, sets)).toEqual(['peachy'])
    expect(lookbookSearchParams({ color: 'peachy,milky' })).toBe('?color=peachy%2Cmilky')
    expect(withLookbookColors({ tag: 'peachy', shape: 'Almond' }, ['milky'], sets)).toEqual({
      tag: undefined,
      shape: 'Almond',
      color: 'milky',
    })
    expect(withoutLookbookColor({ color: 'peachy,milky' }, 'peachy', sets)).toEqual({
      color: 'milky',
    })
  })

  it('only offers lookbook colors that exist on published sets', () => {
    const open = availableLookbookFilterOptions(sets, {}, ['milky', 'peachy', 'ghost', 'navy'])
    expect(open.colorTags).toEqual(['milky', 'peachy'])
    const almond = availableLookbookFilterOptions(sets, { shape: 'Almond' }, ['milky', 'peachy', 'navy'])
    expect(almond.colorTags).toEqual(['peachy'])
    const selectedHidden = availableLookbookFilterOptions(sets, { shape: 'Almond', color: 'milky' }, [
      'milky',
      'peachy',
    ])
    expect(selectedHidden.colorTags).toContain('milky')
  })

  it('stores and clears the lookbook query for set-detail return trips', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value)
      },
      removeItem: (key: string) => {
        store.delete(key)
      },
    }

    rememberLookbookQuery(storage, lookbookSearchParams({ shape: 'Almond', tag: 'chrome', pick: '1' }))
    expect(readLookbookQuery(storage)).toBe('?shape=Almond&tag=chrome&pick=1')
    expect(lookbookListHref(readLookbookQuery(storage))).toBe('/lookbook?shape=Almond&tag=chrome&pick=1')

    rememberLookbookQuery(storage, '')
    expect(readLookbookQuery(storage)).toBe('')
    expect(lookbookListHref(readLookbookQuery(storage))).toBe('/lookbook')
  })

  it('encodes the lookbook query cookie for server-rendered return links', () => {
    expect(lookbookQueryCookieHeader('?shape=Almond&tag=chrome')).toContain(
      'lr_lookbook_query=%3Fshape%3DAlmond%26tag%3Dchrome',
    )
    expect(readLookbookQueryCookie('lr_lookbook_query=%3Fshape%3DAlmond%26tag%3Dchrome')).toBe(
      '?shape=Almond&tag=chrome',
    )
    expect(decodeLookbookQueryCookieValue('?shape%3DAlmond%26tag%3Dchrome')).toBe('?shape=Almond&tag=chrome')
    expect(decodeLookbookQueryCookieValue('?shape=Almond&tag=chrome')).toBe('?shape=Almond&tag=chrome')
    expect(lookbookQueryCookieHeader('')).toContain('Max-Age=0')
    expect(readLookbookQueryCookie('')).toBe('')
  })

  it('overrides a stale lookbook breadcrumb href with the saved filter query', () => {
    expect(
      lookbookBreadcrumbOverrideHref({
        pathname: '/lookbook/5',
        linkHref: '/lookbook',
        inBreadcrumbBar: true,
        savedQuery: '?shape=Almond',
      }),
    ).toBe('/lookbook?shape=Almond')
    expect(
      lookbookBreadcrumbOverrideHref({
        pathname: '/lookbook/5',
        linkHref: '/lookbook?shape=Almond',
        inBreadcrumbBar: true,
        savedQuery: '?shape=Almond',
      }),
    ).toBe(null)
    expect(
      lookbookBreadcrumbOverrideHref({
        pathname: '/lookbook/5',
        linkHref: '/lookbook',
        inBreadcrumbBar: false,
        savedQuery: '?shape=Almond',
      }),
    ).toBe(null)
  })
})
