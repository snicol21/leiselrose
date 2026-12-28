import { describe, expect, it } from 'vitest'
import {
  CARD_TAG_MAX_VISIBLE,
  fitCardTagCount,
  initialCardTagVisibleCount,
  lookbookSetTagLabels,
} from '../../src/lib/card-tags'

describe('card tag labels', () => {
  it('lists studio, color, and vibe tags in card order', () => {
    expect(
      lookbookSetTagLabels({
        tags: ['christmas', 'holiday'],
        colorTags: ['peachy'],
        vibeTags: ['glossy'],
      }),
    ).toEqual(['Christmas', 'Holiday', 'Peachy', 'Glossy'])
  })
})

describe('card tag overflow fitting', () => {
  it('starts with at most two tags so a 390px card row stays single line', () => {
    expect(initialCardTagVisibleCount(0)).toBe(0)
    expect(initialCardTagVisibleCount(1)).toBe(1)
    expect(initialCardTagVisibleCount(2)).toBe(2)
    expect(initialCardTagVisibleCount(7)).toBe(2)
  })

  it('shows up to three tags when they fit with the overflow chip', () => {
    expect(fitCardTagCount([52, 48, 44, 50, 46], 220, 28)).toBe(3)
    expect(CARD_TAG_MAX_VISIBLE).toBe(3)
  })

  it('drops to two tags when three pills plus overflow cannot fit', () => {
    expect(fitCardTagCount([70, 68, 66, 64], 180, 28)).toBe(2)
  })

  it('keeps a single tag when the row is extremely narrow', () => {
    expect(fitCardTagCount([90, 80, 70], 60, 28)).toBe(1)
  })

  it('shows every tag when the full set fits without overflow', () => {
    expect(fitCardTagCount([40, 42], 200, 28)).toBe(2)
    expect(fitCardTagCount([40, 42, 38], 200, 28)).toBe(3)
  })
})
