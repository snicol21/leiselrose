import {
  NAIL_SET_TAGS,
  isNailSetTag,
  nailSetTagLabel,
  type NailSetTag,
} from './constants'

export const COLOR_TAG_OPTIONS = [
  'peachy',
  'sheer',
  'cherry',
  'black',
  'milky',
  'white',
  'rose',
  'gold',
  'blush',
  'cream',
  'cocoa',
  'nude',
  'chrome',
  'red',
  'pink',
  'silver',
] as const

export const VIBE_TAG_OPTIONS = [
  'glossy',
  'soft',
  'soft glam',
  'dramatic',
  'clean',
  'minimal',
  'romantic',
  'detailed',
  'everyday',
  'warm',
  'classic',
] as const

export const COLOR_TAG_SWATCHES: Record<string, string> = {
  peachy: '#f4b2a1',
  sheer: '#f7e7e1',
  cherry: '#9b1b30',
  black: '#1a1a1a',
  milky: '#f4ede4',
  white: '#f7f3ee',
  rose: '#c97b84',
  gold: '#d4af77',
  blush: '#e8b4b8',
  cream: '#f3e6d0',
  cocoa: '#6b3f2a',
  nude: '#d4b5a0',
  chrome: '#c5cdd6',
  red: '#c4333a',
  pink: '#e38aa0',
  silver: '#c0c6ce',
}

export type SetTagKind = 'color' | 'vibe' | 'studio'

export type SetTagSelection = {
  tags: NailSetTag[]
  colorTags: string[]
  vibeTags: string[]
}

export type ActiveTagItem = {
  kind: SetTagKind
  value: string
  label: string
  swatch?: string
}

export function normalizeFreeformTag(value: string): string {
  return value.replace(/,/g, ' ').replace(/\s+/g, ' ').trim()
}

export function tagKey(value: string): string {
  return normalizeFreeformTag(value).toLowerCase()
}

export function uniqueFreeformTags(values: string[]): string[] {
  const seen = new Set<string>()
  const next: string[] = []
  for (const value of values) {
    const tag = normalizeFreeformTag(value)
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    next.push(tag)
  }
  return next
}

export function uniqueStudioTags(values: string[]): NailSetTag[] {
  const seen = new Set<NailSetTag>()
  const next: NailSetTag[] = []
  for (const value of values) {
    if (!isNailSetTag(value) || seen.has(value)) continue
    seen.add(value)
    next.push(value)
  }
  return next
}

export function hasFreeformTag(values: string[], value: string): boolean {
  const key = tagKey(value)
  return Boolean(key) && values.some((item) => tagKey(item) === key)
}

export function toggleFreeformTag(values: string[], value: string): string[] {
  const tag = normalizeFreeformTag(value)
  if (!tag) return uniqueFreeformTags(values)
  if (hasFreeformTag(values, tag)) {
    return values.filter((item) => tagKey(item) !== tagKey(tag))
  }
  return uniqueFreeformTags([...values, tag])
}

export function removeFreeformTag(values: string[], value: string): string[] {
  const key = tagKey(value)
  if (!key) return uniqueFreeformTags(values)
  return values.filter((item) => tagKey(item) !== key)
}

export function toggleStudioTag(values: NailSetTag[], tag: NailSetTag): NailSetTag[] {
  if (values.includes(tag)) return values.filter((item) => item !== tag)
  return uniqueStudioTags([...values, tag])
}

export function removeStudioTag(values: NailSetTag[], tag: string): NailSetTag[] {
  return values.filter((item) => item !== tag)
}

export function selectedTagCount(selection: SetTagSelection): number {
  return selection.colorTags.length + selection.vibeTags.length + selection.tags.length
}

export function colorTagSwatch(tag: string): string | undefined {
  return COLOR_TAG_SWATCHES[tagKey(tag)]
}

export function catalogWithSelected(catalog: readonly string[], selected: string[]): string[] {
  const options = uniqueFreeformTags([...catalog])
  for (const tag of uniqueFreeformTags(selected)) {
    if (!hasFreeformTag(options, tag)) options.push(tag)
  }
  return options
}

export function matchesTagQuery(value: string, query: string, label = value): boolean {
  const needle = tagKey(query)
  if (!needle) return true
  return tagKey(value).includes(needle) || tagKey(label).includes(needle)
}

export function filterTagOptions(
  options: string[],
  query: string,
  labelOf: (value: string) => string = (value) => value,
): string[] {
  return options.filter((option) => matchesTagQuery(option, query, labelOf(option)))
}

export function canAddCustomTag(query: string, existing: string[]): boolean {
  const tag = normalizeFreeformTag(query)
  return Boolean(tag) && !hasFreeformTag(existing, tag)
}

export function addCustomFreeformTag(values: string[], query: string): string[] {
  const tag = normalizeFreeformTag(query)
  if (!tag) return uniqueFreeformTags(values)
  if (hasFreeformTag(values, tag)) return uniqueFreeformTags(values)
  return uniqueFreeformTags([...values, tag])
}

export function activeTagItems(selection: SetTagSelection): ActiveTagItem[] {
  return [
    ...uniqueFreeformTags(selection.colorTags).map((value) => ({
      kind: 'color' as const,
      value,
      label: value,
      swatch: colorTagSwatch(value),
    })),
    ...uniqueFreeformTags(selection.vibeTags).map((value) => ({
      kind: 'vibe' as const,
      value,
      label: value,
    })),
    ...uniqueStudioTags(selection.tags).map((value) => ({
      kind: 'studio' as const,
      value,
      label: nailSetTagLabel(value),
    })),
  ]
}

export function removeActiveTag(selection: SetTagSelection, item: ActiveTagItem): SetTagSelection {
  if (item.kind === 'color') {
    return { ...selection, colorTags: removeFreeformTag(selection.colorTags, item.value) }
  }
  if (item.kind === 'vibe') {
    return { ...selection, vibeTags: removeFreeformTag(selection.vibeTags, item.value) }
  }
  return { ...selection, tags: removeStudioTag(selection.tags, item.value) }
}

export function emptyTagSelection(): SetTagSelection {
  return { tags: [], colorTags: [], vibeTags: [] }
}

export function tagSelectionsEqual(left: SetTagSelection, right: SetTagSelection): boolean {
  return (
    left.tags.length === right.tags.length &&
    left.colorTags.length === right.colorTags.length &&
    left.vibeTags.length === right.vibeTags.length &&
    left.tags.every((tag, index) => tag === right.tags[index]) &&
    left.colorTags.every((tag, index) => tagKey(tag) === tagKey(right.colorTags[index] || '')) &&
    left.vibeTags.every((tag, index) => tagKey(tag) === tagKey(right.vibeTags[index] || ''))
  )
}

export function studioTagOptions(): NailSetTag[] {
  return [...NAIL_SET_TAGS]
}
