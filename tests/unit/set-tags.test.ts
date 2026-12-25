import { describe, expect, it } from 'vitest'
import {
  COLOR_TAG_OPTIONS,
  activeTagItems,
  addCustomFreeformTag,
  canAddCustomTag,
  catalogWithSelected,
  emptyTagSelection,
  filterTagOptions,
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
    expect(filterTagOptions([...COLOR_TAG_OPTIONS], 'pea')).toEqual(['peachy'])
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
    expect(items.map((item) => item.label)).toEqual(['peachy', 'glossy', 'Bridal'])
    expect(items[0]?.swatch).toBe('#f4b2a1')
    expect(
      removeActiveTag(
        { tags: ['bridal'], colorTags: ['peachy'], vibeTags: ['glossy'] },
        items[0]!,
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
