import { describe, expect, it } from 'vitest'
import { formatTagDisplayLabel, nailSetTagFromValue, nailSetTagLabel } from '../../src/lib/constants'
import { filterLookbookSets, lookbookFilterPills } from '../../src/lib/lookbook-filters'
import { filterTagOptions, matchesTagQuery } from '../../src/lib/set-tags'
import type { PublicLookbookSet } from '../../src/lib/privacy'

const sets: PublicLookbookSet[] = [
  {
    id: '1',
    title: 'Holiday Chrome',
    shape: 'Almond',
    length: 'Medium',
    technique: 'Gel-X',
    colorTags: ['Peachy', 'baby blue'],
    vibeTags: ['Soft Glam'],
    tags: ['christmas', 'french'],
    completedAt: '2026-12-20T00:00:00.000Z',
    leiselsPick: true,
    photos: [{ url: '/demo.png', alt: 'Holiday set' }],
  },
]

describe('tag display labels', () => {
  it('formats regular colors and vibes in sentence case', () => {
    expect(formatTagDisplayLabel('baby blue')).toBe('Baby blue')
    expect(formatTagDisplayLabel('hot pink')).toBe('Hot pink')
    expect(formatTagDisplayLabel('polka dot')).toBe('Polka dot')
    expect(formatTagDisplayLabel('cat eye')).toBe('Cat eye')
    expect(formatTagDisplayLabel('SOFT GLAM')).toBe('Soft glam')
    expect(formatTagDisplayLabel('peachy')).toBe('Peachy')
  })

  it('keeps proper nouns and acronyms while sentence-casing the rest', () => {
    expect(formatTagDisplayLabel('french')).toBe('French')
    expect(formatTagDisplayLabel('pink floral french')).toBe('Pink floral French')
    expect(formatTagDisplayLabel('3d')).toBe('3D')
    expect(formatTagDisplayLabel('y2k')).toBe('Y2K')
    expect(formatTagDisplayLabel('gel-x')).toBe('Gel-X')
    expect(formatTagDisplayLabel('christmas chrome')).toBe('Christmas chrome')
    expect(formatTagDisplayLabel('halloween')).toBe('Halloween')
    expect(formatTagDisplayLabel('valentines')).toBe("Valentine's")
    expect(formatTagDisplayLabel("new year's")).toBe("New Year's")
  })

  it('maps studio tags through the shared label helper', () => {
    expect(nailSetTagLabel('french')).toBe('French')
    expect(nailSetTagLabel('French')).toBe('French')
    expect(nailSetTagLabel('3d-art')).toBe('3D art')
    expect(nailSetTagLabel('cat-eye')).toBe('Cat eye')
    expect(nailSetTagLabel('valentines')).toBe("Valentine's")
    expect(nailSetTagFromValue('CHRISTMAS')).toBe('christmas')
  })
})

describe('case-insensitive tag matching', () => {
  it('matches lookbook filters regardless of stored or query casing', () => {
    expect(filterLookbookSets(sets, { tag: 'Christmas' }).map((set) => set.id)).toEqual(['1'])
    expect(filterLookbookSets(sets, { tag: 'FRENCH' }).map((set) => set.id)).toEqual(['1'])
    expect(filterLookbookSets(sets, { color: 'PEACHY' }).map((set) => set.id)).toEqual(['1'])
    expect(filterLookbookSets(sets, { tag: 'soft glam' }).map((set) => set.id)).toEqual(['1'])
    expect(filterLookbookSets(sets, { tag: 'Baby Blue' }).map((set) => set.id)).toEqual(['1'])
  })

  it('labels active filter pills in sentence case without changing query keys', () => {
    expect(lookbookFilterPills({ tag: 'christmas' })).toEqual([{ key: 'tag', label: 'Christmas' }])
    expect(lookbookFilterPills({ tag: 'soft glam' })).toEqual([{ key: 'tag', label: 'Soft glam' }])
    expect(lookbookFilterPills({ tag: 'cat-eye' })).toEqual([{ key: 'tag', label: 'Cat eye' }])
  })

  it('matches picker search against stored values and display labels', () => {
    expect(matchesTagQuery('baby blue', 'BABY', formatTagDisplayLabel('baby blue'))).toBe(true)
    expect(filterTagOptions(['baby blue', 'hot pink'], 'Hot', formatTagDisplayLabel)).toEqual(['hot pink'])
    expect(filterTagOptions(['3d-art', 'bridal'], '3d', nailSetTagLabel)).toEqual(['3d-art'])
  })
})
