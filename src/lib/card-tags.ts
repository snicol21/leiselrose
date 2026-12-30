import { formatTagDisplayLabel, nailSetTagLabel } from './constants'

export const CARD_TAG_MAX_VISIBLE = 3
export const CARD_TAG_GAP_PX = 4

export function lookbookSetTagLabels(set: {
  tags: string[]
  colorTags: string[]
  vibeTags: string[]
}): string[] {
  return [
    ...set.tags.map(nailSetTagLabel),
    ...set.colorTags.map(formatTagDisplayLabel),
    ...set.vibeTags.map(formatTagDisplayLabel),
  ]
}

export function initialCardTagVisibleCount(tagCount: number, maxVisible = CARD_TAG_MAX_VISIBLE): number {
  if (tagCount <= 0) return 0
  if (tagCount <= 2) return tagCount
  return Math.min(2, maxVisible, tagCount)
}

export function fitCardTagCount(
  widths: number[],
  available: number,
  overflowWidth: number,
  gap = CARD_TAG_GAP_PX,
  maxVisible = CARD_TAG_MAX_VISIBLE,
): number {
  const total = widths.length
  if (total === 0) return 0
  if (available <= 0) return Math.min(total, maxVisible, initialCardTagVisibleCount(total, maxVisible) || 1)

  const cap = Math.min(total, maxVisible)
  for (let count = cap; count >= 1; count -= 1) {
    const hidden = total - count
    let used = 0
    for (let index = 0; index < count; index += 1) {
      used += (widths[index] ?? 0) + (index > 0 ? gap : 0)
    }
    if (hidden > 0) used += gap + overflowWidth
    if (used <= available + 0.5) return count
  }
  return 1
}
