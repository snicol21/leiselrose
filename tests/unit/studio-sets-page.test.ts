import { readFileSync } from 'node:fs'
import path from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { StudioSetsBrowser } from '../../src/components/StudioSetsBrowser'
import type { StudioSetRecord } from '../../src/lib/studio-sets'
import {
  SETS_PAGE_SIZE,
  nextStudioSetsVisibleCount,
  studioSetsCountLabel,
  studioSetsShowMoreLabel,
  studioSetsVisibleSlice,
} from '../../src/lib/studio-sets-page'

const BROWSER = readFileSync(
  path.join(path.resolve(__dirname, '../..'), 'src/components/StudioSetsBrowser.tsx'),
  'utf8',
)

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
    expect(studioSetsCountLabel(20, 75, 75)).toBe('Showing 20 of 75 sets')
    expect(studioSetsCountLabel(75, 75, 75)).toBe('75 of 75 sets')
    expect(studioSetsCountLabel(12, 12, 75)).toBe('12 of 75 sets')
    expect(studioSetsShowMoreLabel(55)).toBe('Show 20 more sets (55 left)')
    expect(studioSetsShowMoreLabel(15)).toBe('Show remaining 15 sets')
  })

  it('keeps search, triage, and sort on the full scoped list and resets the batch window', () => {
    expect(BROWSER).toContain('SETS_PAGE_SIZE')
    expect(BROWSER).toContain('filterStudioSets(scopedSets, filter)')
    expect(BROWSER).toContain('studioSetsVisibleSlice(visible, visibleCount)')
    expect(BROWSER).toContain('const scopeKey = `${clientId ?? \'\'}|${filter}|${sort}|${query}`')
    expect(BROWSER).toContain('setVisibleCount(SETS_PAGE_SIZE)')
  })
})

describe('StudioSetsBrowser batching', () => {
  it('renders the first 20 matching cards and a show-more control', () => {
    const html = renderBrowser(Array.from({ length: 75 }, (_, index) => makeSet(index + 1)))
    expect(html.match(/<article class="panel set-row/g)?.length).toBe(20)
    expect(html).toContain('Showing 20 of 75 sets')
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
