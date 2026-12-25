import { describe, expect, it } from 'vitest'
import {
  availableLookbookFilterOptions,
  filterLookbookSets,
  hasActiveLookbookFilters,
  seasonalLookbookSets,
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

  it('only offers filter options that still match the other active filters', () => {
    const open = availableLookbookFilterOptions(sets, {}, ['milky', 'peachy', 'ghost'])
    expect(open.shapes).toEqual(['Almond', 'Square'])
    expect(open.lengths).toEqual(['Short', 'Medium'])
    expect(open.techniques).toEqual(['Gel-X', 'Gel Polish'])
    expect(open.tags).toEqual(['christmas', 'chrome', 'minimal'])
    expect(open.colorTags).toEqual(['milky', 'peachy'])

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
})
