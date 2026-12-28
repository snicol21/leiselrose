import { LENGTHS, NAIL_SET_TAGS, SEASONAL_TAGS, SHAPES, TECHNIQUES, isNailSetTag, nailSetTagLabel } from './constants'
import type { PublicLookbookSet } from './privacy'
import { catalogWithSelected, hasFreeformTag, isCatalogColorTag, tagKey } from './set-tags'


type LookbookSort = 'newest' | 'loved'

export type LookbookFilters = {
  q?: string
  shape?: string
  length?: string
  technique?: string
  tag?: string
  color?: string
  pick?: string
  sort?: LookbookSort
}

export type LookbookFilterKey = keyof LookbookFilters

export type LookbookFilterPill = {
  key: LookbookFilterKey
  label: string
}

const LOOKBOOK_QUERY_STORAGE_KEY = 'lr-lookbook-query'
export const LOOKBOOK_QUERY_COOKIE = 'lr_lookbook_query'
export const LOOKBOOK_QUERY_EVENT = 'lr-lookbook-query'

const LOOKBOOK_QUERY_KEYS: LookbookFilterKey[] = ['q', 'shape', 'length', 'technique', 'tag', 'color', 'pick', 'sort']

export function parseLookbookColors(raw?: string | null): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  const next: string[] = []
  for (const part of raw.split(',')) {
    const tag = part.replace(/\s+/g, ' ').trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    next.push(tag)
  }
  return next
}

function serializeLookbookColors(colors: string[]): string | undefined {
  const next = parseLookbookColors(colors.join(','))
  return next.length ? next.join(',') : undefined
}

function setHasColorTag(set: PublicLookbookSet, color: string): boolean {
  const needle = tagKey(color)
  return Boolean(needle) && set.colorTags.some((item) => tagKey(item) === needle)
}

function publishedColorTags(sets: PublicLookbookSet[]): string[] {
  const tags: string[] = []
  for (const set of sets) {
    for (const tag of set.colorTags) {
      if (!hasFreeformTag(tags, tag)) tags.push(tag)
    }
  }
  return tags
}

function isLookbookColorFilterTag(
  tag: string | undefined,
  sets: PublicLookbookSet[] = [],
): boolean {
  if (!tag || isNailSetTag(tag)) return false
  if (isCatalogColorTag(tag)) return true
  return sets.some((set) => setHasColorTag(set, tag))
}

export function lookbookSelectedColors(
  filters: LookbookFilters,
  sets: PublicLookbookSet[] = [],
): string[] {
  const selected = parseLookbookColors(filters.color)
  if (isLookbookColorFilterTag(filters.tag, sets) && filters.tag && !hasFreeformTag(selected, filters.tag)) {
    selected.push(filters.tag)
  }
  return selected
}

export function withLookbookColors(
  filters: LookbookFilters,
  colors: string[],
  sets: PublicLookbookSet[] = [],
): LookbookFilters {
  const nextTag = isLookbookColorFilterTag(filters.tag, sets) ? undefined : filters.tag
  return {
    ...filters,
    tag: nextTag,
    color: serializeLookbookColors(colors),
  }
}

export function withoutLookbookColor(
  filters: LookbookFilters,
  color: string,
  sets: PublicLookbookSet[] = [],
): LookbookFilters {
  return withLookbookColors(
    filters,
    lookbookSelectedColors(filters, sets).filter((item) => tagKey(item) !== tagKey(color)),
    sets,
  )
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
  const selectedColors = lookbookSelectedColors(filters, sets)
  if (selectedColors.length) {
    next = next.filter((set) => selectedColors.some((color) => setHasColorTag(set, color)))
  }
  if (filters.tag && !isLookbookColorFilterTag(filters.tag, sets)) {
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
      parseLookbookColors(filters.color).length ||
      filters.pick === '1' ||
      filters.pick === 'true',
  )
}

export function lookbookFiltersFromSearchParams(
  params: Pick<URLSearchParams, 'get'>,
): LookbookFilters {
  return {
    q: params.get('q') || undefined,
    shape: params.get('shape') || undefined,
    length: params.get('length') || undefined,
    technique: params.get('technique') || undefined,
    tag: params.get('tag') || undefined,
    color: serializeLookbookColors(parseLookbookColors(params.get('color'))),
    pick: params.get('pick') || undefined,
    sort: params.get('sort') === 'loved' ? 'loved' : undefined,
  }
}

export function isLookbookPickActive(filters: LookbookFilters): boolean {
  return filters.pick === '1' || filters.pick === 'true'
}

export function lookbookPanelFilterCount(filters: LookbookFilters): number {
  let count = 0
  if (filters.shape) count += 1
  if (filters.length) count += 1
  if (filters.technique) count += 1
  if (filters.tag && (isNailSetTag(filters.tag) || !isCatalogColorTag(filters.tag))) count += 1
  if (isLookbookPickActive(filters)) count += 1
  return count
}

export function lookbookFilterPills(filters: LookbookFilters): LookbookFilterPill[] {
  const pills: LookbookFilterPill[] = []
  const query = filters.q?.trim()
  if (query) pills.push({ key: 'q', label: query })
  if (filters.shape) pills.push({ key: 'shape', label: filters.shape })
  if (filters.length) pills.push({ key: 'length', label: filters.length })
  if (filters.technique) pills.push({ key: 'technique', label: filters.technique })
  if (filters.tag && !isLookbookColorFilterTag(filters.tag)) {
    pills.push({ key: 'tag', label: nailSetTagLabel(filters.tag) })
  }
  if (isLookbookPickActive(filters)) pills.push({ key: 'pick', label: "Leisel's Pick" })
  return pills
}

export function withoutLookbookFilter(filters: LookbookFilters, key: LookbookFilterKey): LookbookFilters {
  return { ...filters, [key]: undefined }
}

export function lookbookSetCountLabel(visible: number, total: number, filtered: boolean): string {
  if (filtered) {
    const noun = total === 1 ? 'set' : 'sets'
    return `${visible} of ${total} ${noun}`
  }
  return visible === 1 ? '1 set' : `${visible} sets`
}

function normalizeLookbookQuery(raw?: string | null): string {
  if (!raw) return ''
  const source = raw.startsWith('?') ? raw.slice(1) : raw
  const params = new URLSearchParams(source)
  const next = new URLSearchParams()
  for (const key of LOOKBOOK_QUERY_KEYS) {
    const value = params.get(key)?.trim()
    if (!value) continue
    if (key === 'pick') {
      if (value === '1' || value === 'true') next.set('pick', '1')
      continue
    }
    if (key === 'sort') {
      if (value === 'loved') next.set('sort', 'loved')
      continue
    }
    if (key === 'color') {
      const colors = serializeLookbookColors(parseLookbookColors(value))
      if (colors) next.set('color', colors)
      continue
    }
    next.set(key, value)
  }
  const query = next.toString()
  return query ? `?${query}` : ''
}

export function decodeLookbookQueryCookieValue(raw?: string | null): string {
  if (!raw) return ''
  try {
    return normalizeLookbookQuery(decodeURIComponent(raw))
  } catch {
    return normalizeLookbookQuery(raw)
  }
}

export function lookbookListHref(query?: string | null): string {
  const normalized = normalizeLookbookQuery(query)
  return normalized ? `/lookbook${normalized}` : '/lookbook'
}

export function lookbookBreadcrumbOverrideHref(opts: {
  pathname: string
  linkHref: string
  inBreadcrumbBar: boolean
  savedQuery?: string | null
}): string | null {
  if (!opts.inBreadcrumbBar) return null
  const path = (opts.pathname.split('?')[0] || '/').replace(/\/$/, '') || '/'
  if (!path.startsWith('/lookbook/')) return null
  const href = opts.linkHref.trim()
  if (href !== '/lookbook' && !href.startsWith('/lookbook?')) return null
  const next = lookbookListHref(opts.savedQuery)
  return next === href ? null : next
}

function notifyLookbookQueryChange() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(LOOKBOOK_QUERY_EVENT))
}

export function lookbookQueryCookieHeader(query: string): string {
  const normalized = normalizeLookbookQuery(query)
  if (!normalized) return `${LOOKBOOK_QUERY_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
  return `${LOOKBOOK_QUERY_COOKIE}=${encodeURIComponent(normalized)}; Path=/; SameSite=Lax`
}

export function readLookbookQueryCookie(cookieSource?: string | null): string {
  if (!cookieSource) return ''
  for (const part of cookieSource.split(';')) {
    const trimmed = part.trim()
    if (!trimmed.startsWith(`${LOOKBOOK_QUERY_COOKIE}=`)) continue
    const raw = trimmed.slice(LOOKBOOK_QUERY_COOKIE.length + 1)
    try {
      return normalizeLookbookQuery(decodeURIComponent(raw))
    } catch {
      return normalizeLookbookQuery(raw)
    }
  }
  return ''
}

function writeLookbookQueryCookie(query: string) {
  if (typeof document === 'undefined') return
  document.cookie = lookbookQueryCookieHeader(query)
}

export function rememberLookbookQuery(
  storage: Pick<Storage, 'setItem' | 'removeItem'> | null | undefined,
  query: string,
): void {
  const normalized = normalizeLookbookQuery(query)
  writeLookbookQueryCookie(normalized)
  if (!storage) {
    notifyLookbookQueryChange()
    return
  }
  try {
    if (normalized) storage.setItem(LOOKBOOK_QUERY_STORAGE_KEY, normalized)
    else storage.removeItem(LOOKBOOK_QUERY_STORAGE_KEY)
    notifyLookbookQueryChange()
  } catch {
    notifyLookbookQueryChange()
  }
}

export function readLookbookQuery(
  storage: Pick<Storage, 'getItem'> | null | undefined,
): string {
  if (storage) {
    try {
      const stored = normalizeLookbookQuery(storage.getItem(LOOKBOOK_QUERY_STORAGE_KEY))
      if (stored) return stored
    } catch {
      // Fall through to the cookie when session storage is unavailable.
    }
  }
  if (typeof document === 'undefined') return ''
  return readLookbookQueryCookie(document.cookie)
}

function setHasTag(set: PublicLookbookSet, tag: string) {
  const needle = tag.toLowerCase()
  return (
    set.tags.some((item) => item.toLowerCase() === needle) ||
    set.colorTags.some((item) => item.toLowerCase() === needle) ||
    set.vibeTags.some((item) => item.toLowerCase() === needle)
  )
}

function withoutFilter(filters: LookbookFilters, key: keyof LookbookFilters): LookbookFilters {
  return { ...filters, [key]: undefined }
}

function keepSelected(options: string[], selected: string | undefined, available: Set<string>) {
  return options.filter((option) => available.has(option) || option === selected)
}

function optionSourceSets(sets: PublicLookbookSet[], filters: LookbookFilters): PublicLookbookSet[] {
  if (filterLookbookSets(sets, filters).length) return sets
  const withoutSearch = { ...filters, q: undefined }
  if (filterLookbookSets(sets, withoutSearch).length) {
    return filterLookbookSets(sets, withoutSearch)
  }
  return sets
}

export function availableLookbookFilterOptions(
  sets: PublicLookbookSet[],
  filters: LookbookFilters,
  colorTags: string[],
) {
  const source = optionSourceSets(sets, filters)
  const optionFilters = filterLookbookSets(sets, filters).length ? filters : { ...filters, q: undefined }
  const shapePool = filterLookbookSets(source, withoutFilter(optionFilters, 'shape'))
  const lengthPool = filterLookbookSets(source, withoutFilter(optionFilters, 'length'))
  const techniquePool = filterLookbookSets(source, withoutFilter(optionFilters, 'technique'))
  const tagPool = filterLookbookSets(source, {
    ...withoutFilter(optionFilters, 'tag'),
    color: undefined,
  })
  const publishedColors = publishedColorTags(sets)
  const selectedColors = lookbookSelectedColors(filters, sets)
  const catalogColors = catalogWithSelected(colorTags.length ? colorTags : publishedColors, selectedColors)

  return {
    shapes: keepSelected(
      [...SHAPES],
      filters.shape,
      new Set(shapePool.map((set) => set.shape)),
    ),
    lengths: keepSelected(
      [...LENGTHS],
      filters.length,
      new Set(lengthPool.map((set) => set.length)),
    ),
    techniques: keepSelected(
      [...TECHNIQUES],
      filters.technique,
      new Set(techniquePool.map((set) => set.technique)),
    ),
    tags: keepSelected(
      [...NAIL_SET_TAGS],
      filters.tag && (NAIL_SET_TAGS as readonly string[]).includes(filters.tag) ? filters.tag : undefined,
      new Set(NAIL_SET_TAGS.filter((tag) => tagPool.some((set) => setHasTag(set, tag)))),
    ),
    colorTags: keepSelectedColors(
      catalogColors,
      selectedColors,
      new Set(catalogColors.filter((tag) => tagPool.some((set) => setHasColorTag(set, tag)))),
    ),
    vibeTags: keepSelected(
      uniqueLookbookVibeTags(sets),
      filters.tag &&
        !isNailSetTag(filters.tag) &&
        !isLookbookColorFilterTag(filters.tag, sets)
        ? filters.tag
        : undefined,
      new Set(uniqueLookbookVibeTags(sets).filter((tag) => tagPool.some((set) => setHasTag(set, tag)))),
    ),
  }
}

function uniqueLookbookVibeTags(sets: PublicLookbookSet[]): string[] {
  const tags: string[] = []
  for (const set of sets) {
    for (const tag of set.vibeTags) {
      if (!hasFreeformTag(tags, tag)) tags.push(tag)
    }
  }
  return tags
}

function keepSelectedColors(options: string[], selected: string[], available: Set<string>) {
  return options.filter(
    (option) => available.has(option) || selected.some((color) => tagKey(color) === tagKey(option)),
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
  const colors = serializeLookbookColors(parseLookbookColors(filters.color))
  if (colors) params.set('color', colors)
  if (filters.pick === '1' || filters.pick === 'true') params.set('pick', '1')
  if (filters.sort === 'loved') params.set('sort', 'loved')
  const query = params.toString()
  return query ? `?${query}` : ''
}

export function isLookbookMostLoved(filters: LookbookFilters): boolean {
  return filters.sort === 'loved'
}
