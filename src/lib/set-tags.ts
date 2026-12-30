import {
  NAIL_SET_TAGS,
  formatTagDisplayLabel,
  isNailSetTag,
  nailSetTagLabel,
  type NailSetTag,
} from './constants'

export const COLOR_TAG_GROUPS = [
  {
    label: 'Pinks and reds',
    options: ['pink', 'blush', 'rose', 'peachy', 'coral', 'red', 'cherry', 'burgundy'],
  },
  {
    label: 'Neutrals and whites',
    options: ['white', 'milky', 'sheer', 'cream', 'nude', 'taupe', 'cocoa', 'brown', 'black'],
  },
  {
    label: 'Greens and blues',
    options: ['mint', 'sage', 'olive', 'green', 'emerald', 'teal', 'baby blue', 'blue', 'navy'],
  },
  {
    label: 'Purples and warm',
    options: ['lilac', 'lavender', 'purple', 'plum', 'butter yellow', 'yellow', 'orange'],
  },
  {
    label: 'Metallics and finishes',
    options: ['gold', 'champagne', 'silver', 'chrome', 'pearl', 'glitter'],
  },
] as const

export const COLOR_TAG_OPTIONS = COLOR_TAG_GROUPS.flatMap((group) => [...group.options])

export const LEGACY_COLOR_TAG_OPTIONS = [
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
  pink: '#e38aa0',
  blush: '#e8b4b8',
  rose: '#c97b84',
  peachy: '#f4b2a1',
  coral: '#ff7f6a',
  red: '#c4333a',
  cherry: '#9b1b30',
  burgundy: '#6b1d2a',
  white: '#f7f3ee',
  milky: '#f4ede4',
  sheer: '#f7e7e1',
  cream: '#f3e6d0',
  nude: '#d4b5a0',
  taupe: '#8d7b6a',
  cocoa: '#6b3f2a',
  brown: '#4a2c1a',
  black: '#1a1a1a',
  mint: '#b7e0c8',
  sage: '#9caf88',
  olive: '#6b7c3a',
  green: '#3d8b5a',
  emerald: '#0f7a4a',
  teal: '#2a8f8a',
  'baby blue': '#a9d4ea',
  blue: '#3d6ea8',
  navy: '#1b2a4a',
  lilac: '#d4c2ea',
  lavender: '#b39ddb',
  purple: '#7b4ea3',
  plum: '#6b2d5b',
  'butter yellow': '#f3e3a1',
  yellow: '#e6c84a',
  orange: '#e07a2f',
  gold: '#d4af77',
  champagne: '#e6d3a3',
  silver: '#c0c6ce',
  chrome: '#c5cdd6',
  pearl: '#efe6dc',
  glitter: '#d7c4ea',
}

const LIGHT_COLOR_TAGS = new Set([
  'white',
  'milky',
  'sheer',
  'cream',
  'pearl',
  'champagne',
  'butter yellow',
  'baby blue',
  'mint',
])
const DARK_COLOR_TAGS = new Set(['black', 'navy', 'burgundy', 'cocoa', 'brown', 'plum', 'cherry'])
const METAL_COLOR_TAGS = new Set(['gold', 'silver', 'chrome', 'champagne'])
const IRIDESCENT_COLOR_TAGS = new Set(['pearl', 'glitter'])

type SetTagKind = 'color' | 'vibe' | 'studio'

export type ColorTagGroup = {
  label: string
  options: string[]
}

export type ColorTagFinish = 'light' | 'dark' | 'metal' | 'iridescent'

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

function normalizeFreeformTag(value: string): string {
  return value.replace(/,/g, ' ').replace(/\s+/g, ' ').trim()
}

export function tagKey(value: string): string {
  return normalizeFreeformTag(value).toLowerCase()
}

function uniqueFreeformTags(values: string[]): string[] {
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

function uniqueStudioTags(values: string[]): NailSetTag[] {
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

function removeStudioTag(values: NailSetTag[], tag: string): NailSetTag[] {
  return values.filter((item) => item !== tag)
}

export function selectedTagCount(selection: SetTagSelection): number {
  return selection.colorTags.length + selection.vibeTags.length + selection.tags.length
}

export function colorTagSwatch(tag: string): string | undefined {
  return COLOR_TAG_SWATCHES[tagKey(tag)]
}

export function isCatalogColorTag(tag: string): boolean {
  return Boolean(COLOR_TAG_SWATCHES[tagKey(tag)])
}

export function colorTagFinish(tag: string): ColorTagFinish | undefined {
  const key = tagKey(tag)
  if (IRIDESCENT_COLOR_TAGS.has(key)) return 'iridescent'
  if (METAL_COLOR_TAGS.has(key)) return 'metal'
  if (LIGHT_COLOR_TAGS.has(key)) return 'light'
  if (DARK_COLOR_TAGS.has(key)) return 'dark'
  return undefined
}

export function colorTagSwatchClass(tag: string): string {
  const finish = colorTagFinish(tag)
  return finish ? `tag-swatch is-${finish}` : 'tag-swatch'
}

export function colorTagSwatchStyle(tag: string): { backgroundColor?: string; backgroundImage?: string } {
  const swatch = colorTagSwatch(tag)
  if (!swatch) return {}
  const finish = colorTagFinish(tag)
  if (finish === 'metal') {
    return {
      backgroundColor: swatch,
      backgroundImage:
        'linear-gradient(135deg, rgb(255 255 255 / 0.55), transparent 42%, rgb(255 255 255 / 0.22) 68%, transparent)',
    }
  }
  if (finish === 'iridescent') {
    return {
      backgroundColor: swatch,
      backgroundImage:
        'linear-gradient(135deg, rgb(255 255 255 / 0.62), rgb(186 220 255 / 0.28) 38%, rgb(255 186 220 / 0.28) 68%, rgb(255 255 255 / 0.2))',
    }
  }
  return { backgroundColor: swatch }
}

export function groupColorTags(tags: string[], options?: { includeEmpty?: boolean }): ColorTagGroup[] {
  const remaining = uniqueFreeformTags(tags)
  const groups: ColorTagGroup[] = []
  for (const group of COLOR_TAG_GROUPS) {
    const matched: string[] = []
    for (const option of group.options) {
      const index = remaining.findIndex((tag) => tagKey(tag) === option)
      if (index === -1) continue
      const matchedTag = remaining[index]
      if (!matchedTag) continue
      matched.push(matchedTag)
      remaining.splice(index, 1)
    }
    if (matched.length || options?.includeEmpty) {
      groups.push({ label: group.label, options: matched })
    }
  }
  if (remaining.length) groups.push({ label: 'Other', options: remaining })
  return groups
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
      label: formatTagDisplayLabel(value),
      swatch: colorTagSwatch(value),
    })),
    ...uniqueFreeformTags(selection.vibeTags).map((value) => ({
      kind: 'vibe' as const,
      value,
      label: formatTagDisplayLabel(value),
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
