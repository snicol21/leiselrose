import { SEASONAL_TAGS } from './constants'
import type { PublicLookbookSet } from './privacy'

export type LookbookFilters = {
  q?: string
  shape?: string
  length?: string
  technique?: string
  tag?: string
  pick?: string
}

function matchesKeyword(set: PublicLookbookSet, q: string): boolean {
  const haystack = [
    set.title,
    set.shape,
    set.length,
    set.technique,
    ...set.colorTags,
    ...set.vibeTags,
    ...set.tags,
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q.toLowerCase())
}

export function filterLookbookSets(
  sets: PublicLookbookSet[],
  filters: LookbookFilters = {},
): PublicLookbookSet[] {
  let next = sets
  if (filters.shape) next = next.filter((set) => set.shape === filters.shape)
  if (filters.length) next = next.filter((set) => set.length === filters.length)
  if (filters.technique) next = next.filter((set) => set.technique === filters.technique)
  if (filters.pick === '1' || filters.pick === 'true') {
    next = next.filter((set) => set.leiselsPick)
  }
  if (filters.tag) {
    const tag = filters.tag.toLowerCase()
    next = next.filter(
      (set) =>
        set.tags.some((item) => item.toLowerCase() === tag) ||
        set.colorTags.some((item) => item.toLowerCase() === tag) ||
        set.vibeTags.some((item) => item.toLowerCase() === tag),
    )
  }
  if (filters.q?.trim()) next = next.filter((set) => matchesKeyword(set, filters.q!.trim()))
  return next
}

export function hasActiveLookbookFilters(filters: LookbookFilters): boolean {
  return Boolean(
    filters.q?.trim() ||
      filters.shape ||
      filters.length ||
      filters.technique ||
      filters.tag ||
      filters.pick === '1' ||
      filters.pick === 'true',
  )
}

export function seasonalLookbookSets(sets: PublicLookbookSet[]): PublicLookbookSet[] {
  const seasonal = new Set<string>(SEASONAL_TAGS)
  return sets.filter((set) => set.tags.some((tag) => seasonal.has(tag)))
}

export function lookbookSearchParams(filters: LookbookFilters): string {
  const params = new URLSearchParams()
  if (filters.q?.trim()) params.set('q', filters.q.trim())
  if (filters.shape) params.set('shape', filters.shape)
  if (filters.length) params.set('length', filters.length)
  if (filters.technique) params.set('technique', filters.technique)
  if (filters.tag) params.set('tag', filters.tag)
  if (filters.pick === '1' || filters.pick === 'true') params.set('pick', '1')
  const query = params.toString()
  return query ? `?${query}` : ''
}
