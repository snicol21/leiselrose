import { describe, expect, it } from 'vitest'
import { filterLookbookSets, hasActiveLookbookFilters, seasonalLookbookSets } from '../../src/lib/lookbook-filters'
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
    durationMinutes: 90,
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
    durationMinutes: 50,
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

  it('surfaces seasonal sets and hides the shelf when none are tagged', () => {
    expect(seasonalLookbookSets(sets).map((set) => set.id)).toEqual(['1'])
    expect(seasonalLookbookSets([sets[1]])).toEqual([])
  })
})
