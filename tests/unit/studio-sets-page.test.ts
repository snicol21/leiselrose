import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

import { StudioSetsBrowser } from '../../src/components/StudioSetsBrowser'
import type { StudioSetRecord } from '../../src/lib/studio-sets'
import {
  SETS_PAGE_SIZE,
  nextStudioSetsVisibleCount,
  studioSetsCountLabel,
  studioSetsShowMoreLabel,
  studioSetsVisibleSlice,
} from '../../src/lib/studio-sets-page'

const ROOT = path.resolve(__dirname, '../..')
const PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/sets/(index)/page.tsx'), 'utf8')
const NEW_PAGE = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/sets/new/page.tsx'), 'utf8')
const STUDIO_HOME = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/(index)/page.tsx'), 'utf8')
const CLIENT_HISTORY = readFileSync(path.join(ROOT, 'src/app/(frontend)/studio/clients/[id]/(history)/page.tsx'), 'utf8')
const LOG_SET_FORM = readFileSync(path.join(ROOT, 'src/components/LogSetForm.tsx'), 'utf8')
const BROWSER = readFileSync(path.join(ROOT, 'src/components/StudioSetsBrowser.tsx'), 'utf8')
const HEADER_CSS = readFileSync(path.join(ROOT, 'src/components/StudioSetsBrowser.module.css'), 'utf8')
const GLOBALS = readFileSync(path.join(ROOT, 'src/app/(frontend)/globals.css'), 'utf8')
const SKELETON = readFileSync(path.join(ROOT, 'src/components/RouteSkeletons.tsx'), 'utf8')

function makeSet(id: number, overrides: Partial<StudioSetRecord> = {}): StudioSetRecord {
  return {
    id,
    title: `Set ${id}`,
    notes: '',
    completedAt: `2026-12-${String((id % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    tags: ['pastel'],
    colorTags: [],
    vibeTags: [],
    featuredInLookbook: false,
    leiselsPick: false,
    clientId: id % 5 === 0 ? null : 4,
    clientName: id % 5 === 0 ? null : 'Ava',
    priceCents: 6500,
    tipCents: 0,
    photos: [{ id, url: `/media/set-${id}.jpg`, alt: `Set ${id}` }],
    updatedAt: '2026-12-20T12:00:00.000Z',
    receiptShareToken: null,
    heartCount: id,
    ...overrides,
  }
}

function renderBrowser(sets: StudioSetRecord[], clientId: number | null = null) {
  return renderToStaticMarkup(createElement(StudioSetsBrowser, { sets, clientId, loaded: true }))
}

describe('studio sets batching helpers', () => {
  it('starts with 20 sets and expands by 20 until the matching list is exhausted', () => {
    const sets = Array.from({ length: 75 }, (_, index) => index + 1)
    expect(SETS_PAGE_SIZE).toBe(20)
    expect(studioSetsVisibleSlice(sets, SETS_PAGE_SIZE)).toHaveLength(20)
    expect(nextStudioSetsVisibleCount(SETS_PAGE_SIZE, sets.length)).toBe(40)
    expect(studioSetsVisibleSlice(sets, 40)).toHaveLength(40)
    expect(nextStudioSetsVisibleCount(60, sets.length)).toBe(75)
    expect(studioSetsVisibleSlice(sets, 75)).toHaveLength(75)
  })

  it('resets the visible window when search, filter, sort, or client scope changes', () => {
    const afterExpand = nextStudioSetsVisibleCount(40, 75)
    expect(afterExpand).toBe(60)
    expect(SETS_PAGE_SIZE).toBe(20)
    expect(studioSetsCountLabel(20, 75, 75)).toBe('20 of 75 sets')
    expect(studioSetsCountLabel(75, 75, 75)).toBe('75 of 75 sets')
    expect(studioSetsCountLabel(12, 12, 75)).toBe('12 of 75 sets')
    expect(studioSetsShowMoreLabel(55)).toBe('Show 20 more sets (55 left)')
    expect(studioSetsShowMoreLabel(15)).toBe('Show remaining 15 sets')
  })

  it('keeps search, triage, and sort on the full scoped list and resets the batch window', () => {
    expect(BROWSER).toContain('SETS_PAGE_SIZE')
    expect(BROWSER).toContain('filterStudioSets(scopedSets, activeFilter)')
    expect(BROWSER).toContain('studioSetsVisibleSlice(visible, visibleCount)')
    expect(BROWSER).toContain('studioSetsListScope({ clientId, filter: activeFilter, sort, query })')
    expect(BROWSER).toContain('usePersistedListVisibleCount')
  })
})

describe('StudioSetsBrowser batching', () => {
  it('renders the first 20 matching cards and a show-more control', () => {
    const html = renderBrowser(Array.from({ length: 75 }, (_, index) => makeSet(index + 1)))
    expect(html.match(/<article class="panel set-row/g)?.length).toBe(20)
    expect(html).toContain('20 of 75 sets')
    expect(html).not.toContain('Showing 20 of 75 sets')
    expect(html).toContain('Show 20 more sets (55 left)')
    expect(html).toContain('Set 1')
    expect(html).toContain('Set 20')
    expect(html).not.toContain('Set 21')
  })

  it('shows every matching card when the scoped list is already within one page', () => {
    const html = renderBrowser(Array.from({ length: 12 }, (_, index) => makeSet(index + 1)))
    expect(html.match(/<article class="panel set-row/g)?.length).toBe(12)
    expect(html).toContain('12 of 12 sets')
    expect(html).not.toContain('Show remaining')
    expect(html).not.toContain('Show 20 more sets')
  })
})

describe('StudioSetsBrowser header', () => {
  it('places + Add set under the search bar, matching the Add client toolbar', () => {
    const html = renderBrowser(Array.from({ length: 8 }, (_, index) => makeSet(index + 1)))
    const searchAt = html.indexOf('id="set-search"')
    const addSetAt = html.indexOf('>+ Add set</a>')
    expect(searchAt).toBeGreaterThan(-1)
    expect(addSetAt).toBeGreaterThan(searchAt)
    expect(html).toContain('href="/studio/sets/new"')
    expect(html).toContain('class="btn btn-primary studio-create-cta"')
    expect(html).toContain('search-field-icon')
    expect(html).not.toContain('Log set')
    expect(PAGE).not.toContain('hero-actions')
    expect(PAGE).not.toContain('Log set')
    expect(PAGE).not.toContain('Add set')
    expect(STUDIO_HOME).toContain('+ Add set')
    expect(STUDIO_HOME).not.toContain('Log set')
    expect(CLIENT_HISTORY).toContain('+ Add set')
    expect(CLIENT_HISTORY).not.toContain('Log a set')
    expect(NEW_PAGE).toContain("'Add set'")
    expect(NEW_PAGE).toContain('Add a set for ${getFullName(selected)}')
    expect(NEW_PAGE).not.toContain('Log a finished set')
    expect(NEW_PAGE).not.toContain('Log a visit')
    expect(LOG_SET_FORM).toContain("'Save set'")
    expect(LOG_SET_FORM).toContain('saveLabel="Save set"')
    expect(LOG_SET_FORM).not.toContain('Save finished set')
    expect(BROWSER).toContain('href={logSetHref}')
    expect(BROWSER).toContain("clientId == null ? '/studio/sets/new' : `/studio/sets/new?clientId=${clientId}`")
    expect(GLOBALS).toContain('.studio-list-toolbar')
    expect(GLOBALS).toContain('gap: 10px')
    const setsSkeleton = SKELETON.slice(
      SKELETON.indexOf('export function StudioSetsPageSkeleton()'),
      SKELETON.indexOf('export function StudioSetEditorSkeleton()'),
    )
    expect(setsSkeleton).toContain('skeleton-input')
    expect(setsSkeleton.indexOf('skeleton-input')).toBeLessThan(setsSkeleton.indexOf('skeleton-btn'))
    expect(setsSkeleton).not.toContain('hero-actions')
    expect(PAGE).not.toContain('\u2014')
    expect(BROWSER).not.toContain('\u2014')
  })

  it('keeps the active client filter on the Add set link', () => {
    const html = renderBrowser(
      Array.from({ length: 4 }, (_, index) => makeSet(index + 1, { clientId: 4, clientName: 'Ava' })),
      4,
    )
    expect(html).toContain('href="/studio/sets/new?clientId=4"')
    expect(html).toContain('>+ Add set</a>')
    expect(html.indexOf('id="set-search"')).toBeLessThan(html.indexOf('>+ Add set</a>'))
  })

  it('uses a compact search field, count, and segmented sort without a visible label row', () => {
    const html = renderBrowser(
      Array.from({ length: 8 }, (_, index) =>
        makeSet(index + 1, { clientId: 4, clientName: 'Ava', photos: [{ id: index + 1, url: `/media/set-${index + 1}.jpg`, alt: `Set ${index + 1}` }] }),
      ),
    )
    expect(html).toContain('aria-label="Search sets"')
    expect(html).toContain('placeholder="Search title, client, tag, shape..."')
    expect(html).toContain('class="sr-only"')
    expect(html).toContain('Search sets')
    expect(html).not.toContain('Title, client, tag, shape...')
    expect(html).toContain('8 of 8 sets')
    expect(html).toContain('Newest')
    expect(html).toContain('Most loved')
    expect(html).toContain('aria-label="Sort sets"')
    expect(html).not.toContain('All (8)')
    expect(html).not.toContain('Unassigned (')
    expect(html).not.toContain('Needs photos (')
    expect(BROWSER).not.toContain('<label htmlFor="set-search">Search sets</label>')
    expect(BROWSER).not.toContain('studio-set-sort')
    expect(HEADER_CSS).toContain('background: #0b0a0c')
    expect(HEADER_CSS).toContain('flex-wrap: nowrap')
    expect(HEADER_CSS).not.toContain('0 0 16px rgba(244, 178, 161')
    expect(HEADER_CSS).not.toContain('\u2014')
    expect(BROWSER).not.toContain('\u2014')
  })

  it('shows compact cleanup chips only when unassigned or photo-less sets exist', () => {
    const html = renderBrowser([
      makeSet(1, { clientId: 4, clientName: 'Ava' }),
      makeSet(2, { clientId: null, clientName: null }),
      makeSet(3, { clientId: 4, clientName: 'Ava', photos: [] }),
    ])
    expect(html).toContain('All (3)')
    expect(html).toContain('Unassigned (1)')
    expect(html).toContain('Needs photos (1)')
    expect(html).toContain('aria-label="Set filters"')
  })

  it('puts a quick Lookbook toggle on each set card and keeps local list state in sync', () => {
    const html = renderBrowser([
      makeSet(1, { featuredInLookbook: true }),
      makeSet(2, { featuredInLookbook: false }),
      makeSet(3, { featuredInLookbook: false, photos: [] }),
    ])
    expect(html).toContain('In Lookbook')
    expect(html).toContain('Add to Lookbook')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('aria-pressed="false"')
    expect(html).toContain('Add a photo first')
    expect(html).not.toContain('tag is-highlight')
    expect(BROWSER).toContain('StudioLookbookToggle')
    expect(BROWSER).toContain('setLocalSets')
    expect(BROWSER).toContain('featuredInLookbook')
    expect(BROWSER).not.toContain('\u2014')
  })
})
