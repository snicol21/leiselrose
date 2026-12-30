import { describe, expect, it } from 'vitest'
import {
  COLOR_TAG_GROUPS,
  COLOR_TAG_OPTIONS,
  COLOR_TAG_SWATCHES,
  LEGACY_COLOR_TAG_OPTIONS,
  activeTagItems,
  addCustomFreeformTag,
  canAddCustomTag,
  catalogWithSelected,
  colorTagFinish,
  colorTagSwatch,
  emptyTagSelection,
  filterTagOptions,
  groupColorTags,
  matchesTagQuery,
  removeActiveTag,
  removeFreeformTag,
  selectedTagCount,
  tagSelectionsEqual,
  toggleFreeformTag,
  toggleStudioTag,
} from '../../src/lib/set-tags'

describe('set tag selection helpers', () => {
  it('counts selected color, vibe, and studio tags', () => {
    expect(selectedTagCount(emptyTagSelection())).toBe(0)
    expect(
      selectedTagCount({
        tags: ['bridal', 'chrome'],
        colorTags: ['peachy'],
        vibeTags: ['glossy', 'soft'],
      }),
    ).toBe(5)
  })

  it('toggles and removes freeform tags without duplicating case variants', () => {
    expect(toggleFreeformTag(['peachy'], 'Chrome')).toEqual(['peachy', 'Chrome'])
    expect(toggleFreeformTag(['peachy', 'chrome'], 'Chrome')).toEqual(['peachy'])
    expect(removeFreeformTag(['peachy', 'chrome'], 'PEACHY')).toEqual(['chrome'])
    expect(addCustomFreeformTag(['glossy'], 'soft glam')).toEqual(['glossy', 'soft glam'])
    expect(addCustomFreeformTag(['soft glam'], 'Soft Glam')).toEqual(['soft glam'])
  })

  it('toggles studio tags from the existing list', () => {
    expect(toggleStudioTag(['bridal'], 'chrome')).toEqual(['bridal', 'chrome'])
    expect(toggleStudioTag(['bridal', 'chrome'], 'bridal')).toEqual(['chrome'])
  })

  it('filters tags by value or label across groups', () => {
    expect(filterTagOptions([...COLOR_TAG_OPTIONS], 'pea')).toEqual(['peachy', 'pearl'])
    expect(filterTagOptions(['3d-art', 'bridal'], '3d', (tag) => (tag === '3d-art' ? '3D Art' : tag))).toEqual([
      '3d-art',
    ])
    expect(matchesTagQuery('cat-eye', 'eye', 'Cat-eye')).toBe(true)
    expect(matchesTagQuery('bridal', 'chrome', 'Bridal')).toBe(false)
    expect(filterTagOptions(['glossy', 'soft'], '')).toEqual(['glossy', 'soft'])
  })

  it('keeps custom selected tags in the catalog and allows adding unmatched filters', () => {
    expect(catalogWithSelected(['peachy', 'chrome'], ['glass', 'Peachy'])).toEqual(['peachy', 'chrome', 'glass'])
    expect(canAddCustomTag('glass', ['peachy', 'chrome'])).toBe(true)
    expect(canAddCustomTag('Peachy', ['peachy'])).toBe(false)
    expect(canAddCustomTag('   ', ['peachy'])).toBe(false)
  })

  it('builds active pills and removes one without opening the picker', () => {
    const selection = {
      tags: ['bridal'] as const,
      colorTags: ['peachy'],
      vibeTags: ['glossy'],
    }
    const items = activeTagItems({
      tags: [...selection.tags],
      colorTags: selection.colorTags,
      vibeTags: selection.vibeTags,
    })
    expect(items.map((item) => item.label)).toEqual(['Peachy', 'Glossy', 'Bridal'])
    expect(items[0]?.swatch).toBe('#f4b2a1')
    const firstTag = items[0]
    if (!firstTag) throw new Error('Expected an active tag item')
    expect(
      removeActiveTag(
        { tags: ['bridal'], colorTags: ['peachy'], vibeTags: ['glossy'] },
        firstTag,
      ),
    ).toEqual({ tags: ['bridal'], colorTags: [], vibeTags: ['glossy'] })
    expect(
      tagSelectionsEqual(
        { tags: ['bridal'], colorTags: ['Peachy'], vibeTags: ['glossy'] },
        { tags: ['bridal'], colorTags: ['peachy'], vibeTags: ['glossy'] },
      ),
    ).toBe(true)
    expect(
      tagSelectionsEqual(
        { tags: ['bridal'], colorTags: ['peachy'], vibeTags: ['glossy'] },
        { tags: ['bridal'], colorTags: [], vibeTags: ['glossy'] },
      ),
    ).toBe(false)
  })
})

describe('color tag catalog', () => {
  it('keeps the original 16 color tags and swatches', () => {
    expect(LEGACY_COLOR_TAG_OPTIONS).toHaveLength(16)
    for (const tag of LEGACY_COLOR_TAG_OPTIONS) {
      expect(COLOR_TAG_OPTIONS).toContain(tag)
      expect(colorTagSwatch(tag)).toBe(COLOR_TAG_SWATCHES[tag])
    }
    expect(colorTagSwatch('peachy')).toBe('#f4b2a1')
    expect(colorTagSwatch('white')).toBe('#f7f3ee')
    expect(colorTagSwatch('black')).toBe('#1a1a1a')
  })

  it('groups the expanded catalog into five shade families', () => {
    expect(COLOR_TAG_GROUPS.map((group) => group.label)).toEqual([
      'Pinks and reds',
      'Neutrals and whites',
      'Greens and blues',
      'Purples and warm',
      'Metallics and finishes',
    ])
    expect(COLOR_TAG_GROUPS[0]?.options).toEqual([
      'pink',
      'blush',
      'rose',
      'peachy',
      'coral',
      'red',
      'cherry',
      'burgundy',
    ])
    expect(COLOR_TAG_OPTIONS).toHaveLength(39)
    expect(new Set(COLOR_TAG_OPTIONS).size).toBe(COLOR_TAG_OPTIONS.length)
    for (const tag of COLOR_TAG_OPTIONS) {
      expect(COLOR_TAG_SWATCHES[tag]).toMatch(/^#[0-9a-f]{6}$/)
    }
  })

  it('puts custom published colors in Other and marks light, dark, and metallic finishes', () => {
    expect(groupColorTags(['peachy', 'glass', 'navy'])).toEqual([
      { label: 'Pinks and reds', options: ['peachy'] },
      { label: 'Greens and blues', options: ['navy'] },
      { label: 'Other', options: ['glass'] },
    ])
    expect(colorTagFinish('white')).toBe('light')
    expect(colorTagFinish('black')).toBe('dark')
    expect(colorTagFinish('gold')).toBe('metal')
    expect(colorTagFinish('pearl')).toBe('iridescent')
  })

  it('toggles catalog and custom color tags on a set selection', () => {
    const selected = toggleFreeformTag(['peachy'], 'baby blue')
    expect(selected).toEqual(['peachy', 'baby blue'])
    expect(toggleFreeformTag(selected, 'Peachy')).toEqual(['baby blue'])
    expect(addCustomFreeformTag(selected, 'glass slipper')).toEqual(['peachy', 'baby blue', 'glass slipper'])
  })
})
