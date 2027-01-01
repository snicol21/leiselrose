import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PublicLookbookSet } from '../../src/lib/privacy'
import {
  LOOKBOOK_PAGE_SIZE,
  lookbookPagedCountLabel,
  lookbookShowMoreLabel,
  lookbookVisibleSlice,
  nextLookbookVisibleCount,
} from '../../src/lib/lookbook-page'

const searchState = { query: '' }

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => '/lookbook',
  useSearchParams: () => new URLSearchParams(searchState.query),
}))

const { LookbookBrowser } = await import('../../src/components/LookbookBrowser')

const ROOT = path.resolve(__dirname, '../..')
const BROWSER = readFileSync(path.join(ROOT, 'src/components/LookbookBrowser.tsx'), 'utf8')
const QUERIES = readFileSync(path.join(ROOT, 'src/lib/queries.ts'), 'utf8')

function makeSet(id: number, overrides: Partial<PublicLookbookSet> = {}): PublicLookbookSet {
  return {
    id: String(id),
    title: `Set ${id}`,
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: ['peachy'],
    vibeTags: [],
    tags: ['pastel'],
    completedAt: `2026-12-${String((id % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
    leiselsPick: id % 3 === 0,
    photos: [{ url: `/media/set-${id}.jpg`, alt: `Set ${id}` }],
    heartCount: id,
    ...overrides,
  }
}

function renderBrowser(sets: PublicLookbookSet[], query = '') {
  searchState.query = query
  return renderToStaticMarkup(
    createElement(LookbookBrowser, { sets, colorTags: ['peachy'], loaded: true, initialQuery: searchState.query }),
  )
}

describe('lookbook batching helpers', () => {
  it('starts with 24 sets and expands by 24 until the matching list is exhausted', () => {
    const sets = Array.from({ length: 75 }, (_, index) => index + 1)
    expect(LOOKBOOK_PAGE_SIZE).toBe(24)
    expect(lookbookVisibleSlice(sets, LOOKBOOK_PAGE_SIZE)).toHaveLength(24)
    expect(nextLookbookVisibleCount(LOOKBOOK_PAGE_SIZE, sets.length)).toBe(48)
    expect(lookbookVisibleSlice(sets, 48)).toHaveLength(48)
    expect(nextLookbookVisibleCount(72, sets.length)).toBe(75)
    expect(lookbookVisibleSlice(sets, 75)).toHaveLength(75)
  })

  it('resets the visible window when search, filter, or sort changes', () => {
    const afterExpand = nextLookbookVisibleCount(48, 75)
    expect(afterExpand).toBe(72)
    expect(LOOKBOOK_PAGE_SIZE).toBe(24)
    expect(lookbookPagedCountLabel(24, 75, 75, false)).toBe('Showing 24 of 75 sets')
    expect(lookbookPagedCountLabel(75, 75, 75, false)).toBe('75 sets')
    expect(lookbookPagedCountLabel(12, 12, 75, true)).toBe('12 of 75 sets')
    expect(lookbookPagedCountLabel(24, 40, 75, true)).toBe('Showing 24 of 40 sets')
    expect(lookbookShowMoreLabel(51)).toBe('Show 24 more sets (51 left)')
    expect(lookbookShowMoreLabel(15)).toBe('Show remaining 15 sets')
  })

  it('keeps search, filters, and sort on the full list and resets the batch window', () => {
    expect(BROWSER).toContain('LOOKBOOK_PAGE_SIZE')
    expect(BROWSER).toContain('filterLookbookSets(sets, viewFilters)')
    expect(BROWSER).toContain('lookbookVisibleSlice(visible, visibleCount)')
    expect(BROWSER).toContain('const lookbookQuery = lookbookSearchParams(urlFilters)')
    expect(BROWSER).toContain('usePersistedListVisibleCount')
    expect(BROWSER).toContain('listVisibleCountStorageKey(pathname, lookbookQuery)')
    expect(BROWSER).toContain('rememberLookbookQuery(window.sessionStorage, lookbookQuery)')
    expect(BROWSER).toContain('eager={index < 6}')
  })

  it('loads more than 200 featured sets and keeps card payloads to the cover photo', () => {
    expect(QUERIES).toContain('const LOOKBOOK_SET_LIMIT = 2000')
    expect(QUERIES).toContain('limit: LOOKBOOK_SET_LIMIT')
    expect(QUERIES).toContain('lookbookCardPhotos')
    expect(QUERIES).not.toContain('limit: 200,')
  })
})

describe('LookbookBrowser batching', () => {
  beforeEach(() => {
    searchState.query = ''
  })

  it('renders the first 24 matching cards and a show-more control', () => {
    const html = renderBrowser(Array.from({ length: 75 }, (_, index) => makeSet(index + 1)))
    expect(html.match(/<article class="card/g)?.length).toBe(24)
    expect(html).toContain('Showing 24 of 75 sets')
    expect(html).toContain('Show 24 more sets (51 left)')
    expect(html).toContain('class="btn btn-ghost lookbook-more"')
    expect(html).toContain('Set 1')
    expect(html).toContain('Set 24')
    expect(html).not.toContain('Set 25')
    expect(html).toContain('Colors')
    expect(html).toContain('lookbook-controls')
    expect(html).toContain('lookbook-sort')
    expect(html).not.toContain('lookbook-colors-toggle')
    expect(html).not.toContain('Color or vibe')
  })

  it('filters and sorts across the full list, then shows the first 24 matches', () => {
    const sets = Array.from({ length: 40 }, (_, index) =>
      makeSet(index + 1, { shape: index < 30 ? 'Almond' : 'Square' }),
    )
    const html = renderBrowser(sets, 'shape=Almond')
    expect(html.match(/<article class="card/g)?.length).toBe(24)
    expect(html).toContain('Showing 24 of 30 sets')
    expect(html).toContain('Show remaining 6 sets')
    expect(html).toContain('Set 1')
    expect(html).not.toContain('Set 31')
  })

  it('shows every matching card when the list is already within one page', () => {
    const html = renderBrowser(Array.from({ length: 12 }, (_, index) => makeSet(index + 1)))
    expect(html.match(/<article class="card/g)?.length).toBe(12)
    expect(html).toContain('12 sets')
    expect(html).not.toContain('Show remaining')
    expect(html).not.toContain('Show 24 more sets')
  })

  it('activates the Leisel\'s pick filter pill when landing on pick=1', () => {
    const html = renderBrowser(
      [
        makeSet(1, { title: 'Picked Almond', leiselsPick: true }),
        makeSet(2, { title: 'Everyday Square', leiselsPick: false }),
      ],
      'pick=1',
    )
    expect(html).toContain('aria-label="Remove Leisel&#x27;s pick filter"')
    expect(html).toContain('class="chip is-active" type="button" aria-pressed="true">Leisel&#x27;s pick')
    expect(html).toContain('Picked Almond')
    expect(html).not.toContain('Everyday Square')
    expect(html).toContain('1 of 2 sets')
    expect(html).toContain('lookbook-filters-badge')
    expect(html).toContain('Filters, 1 active')
  })

  it('uses a secondary Clear filters button when filters match nothing', () => {
    const html = renderBrowser([makeSet(1)], 'q=zzzz-no-match')
    expect(html).toContain('No sets match those filters')
    expect(html).toContain('Clear filters')
    expect(html).toContain('class="btn btn-secondary"')
    expect(html).not.toContain('class="btn btn-primary"')
  })
})
