const CANONICAL_TITLE_TERMS = [
  "New Year's",
  '4th of July',
  "Valentine's",
  'Gel-X',
  'French',
  '3D',
  'Y2K',
  'BIAB',
  'Christmas',
  'Halloween',
  'Easter',
  'Thanksgiving',
] as const

export type NailSetFreeformTag = {
  tag: string
  id?: string | null
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function lettersOf(value: string): string[] {
  return [...value].filter((char) => char.toLowerCase() !== char.toUpperCase())
}

function isAllCaps(value: string): boolean {
  const letters = lettersOf(value)
  return letters.length > 0 && letters.every((char) => char === char.toUpperCase())
}

function isTitleCaseSegment(segment: string): boolean {
  const letters = lettersOf(segment)
  if (!letters.length) return true
  const [first, ...rest] = letters
  return first === first.toUpperCase() && rest.every((char) => char === char.toLowerCase())
}

function isTitleCaseWord(word: string): boolean {
  return word.split('-').every(isTitleCaseSegment)
}

function isTitleCase(value: string): boolean {
  const words = value.split(' ').filter(Boolean)
  if (words.length < 2) return false
  const alphabeticWords = words.filter((word) => lettersOf(word).length > 0)
  if (alphabeticWords.length < 2) return false
  return alphabeticWords.every(isTitleCaseWord)
}

function capitalizeFirstAlpha(value: string): string {
  const chars = [...value]
  const index = chars.findIndex((char) => char.toLowerCase() !== char.toUpperCase())
  if (index === -1) return value
  chars[index] = chars[index]!.toUpperCase()
  return chars.join('')
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function restoreCanonicalTitleTerms(value: string): string {
  let next = value
  for (const term of CANONICAL_TITLE_TERMS) {
    const pattern = new RegExp(`(^|[^A-Za-z0-9])(${escapeRegExp(term)})(?=$|[^A-Za-z0-9])`, 'gi')
    next = next.replace(pattern, (_match, prefix: string) => `${prefix}${term}`)
  }
  return next
}

export function normalizeSetTitle(raw: string): string {
  const collapsed = collapseWhitespace(raw)
  if (!collapsed) return ''

  const cased =
    isAllCaps(collapsed) || isTitleCase(collapsed)
      ? capitalizeFirstAlpha(collapsed.toLowerCase())
      : capitalizeFirstAlpha(collapsed)

  return restoreCanonicalTitleTerms(cased)
}

function tagTextFromItem(item: unknown): string {
  if (typeof item === 'string') return item
  if (item && typeof item === 'object' && 'tag' in item) {
    return String((item as { tag?: unknown }).tag ?? '')
  }
  return ''
}

function normalizeTagText(value: string): string {
  return collapseWhitespace(value).toLowerCase()
}

function uniqueNormalizedTags(values: string[]): string[] {
  const seen = new Set<string>()
  const next: string[] = []
  for (const value of values) {
    const tag = normalizeTagText(value)
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    next.push(tag)
  }
  return next
}

function looksLikeFreeformTagRows(tags: unknown[]): boolean {
  return tags.some((item) => item != null && typeof item === 'object' && !Array.isArray(item))
}

export function normalizeTagValues(tags: unknown): string[] | NailSetFreeformTag[] {
  if (!Array.isArray(tags)) return []

  if (looksLikeFreeformTagRows(tags)) {
    const seen = new Set<string>()
    const next: NailSetFreeformTag[] = []
    for (const item of tags) {
      const tag = normalizeTagText(tagTextFromItem(item))
      if (!tag || seen.has(tag)) continue
      seen.add(tag)
      const row: NailSetFreeformTag = { tag }
      if (item && typeof item === 'object' && 'id' in item) {
        row.id = (item as { id?: string | null }).id
      }
      next.push(row)
    }
    return next
  }

  return uniqueNormalizedTags(tags.map((item) => tagTextFromItem(item)))
}

function asStudioTags(tags: unknown): string[] {
  const normalized = normalizeTagValues(tags)
  return normalized.map((item) => (typeof item === 'string' ? item : item.tag))
}

function asFreeformTagRows(tags: unknown): NailSetFreeformTag[] {
  if (!Array.isArray(tags)) return []
  if (looksLikeFreeformTagRows(tags)) {
    return normalizeTagValues(tags) as NailSetFreeformTag[]
  }
  return (normalizeTagValues(tags) as string[]).map((tag) => ({ tag }))
}

export function normalizeNailSetWriteData(data: Record<string, unknown>): Record<string, unknown> {
  if (typeof data.title === 'string') {
    data.title = normalizeSetTitle(data.title)
  }
  if (Object.prototype.hasOwnProperty.call(data, 'tags') && data.tags != null) {
    data.tags = asStudioTags(data.tags)
  }
  if (Object.prototype.hasOwnProperty.call(data, 'colorTags') && data.colorTags != null) {
    data.colorTags = asFreeformTagRows(data.colorTags)
  }
  if (Object.prototype.hasOwnProperty.call(data, 'vibeTags') && data.vibeTags != null) {
    data.vibeTags = asFreeformTagRows(data.vibeTags)
  }
  return data
}
