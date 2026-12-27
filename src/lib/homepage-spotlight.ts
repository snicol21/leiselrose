import { NAIL_SET_TAGS, SEASONAL_TAGS, isNailSetTag } from './constants'
import type { PublicLookbookSet } from './privacy'

export const DEFAULT_SPOTLIGHT_TITLE = 'Seasonal & Holiday Spotlight'
export const DEFAULT_SPOTLIGHT_TAG = 'holiday'
export const SPOTLIGHT_TITLE_MAX = 80
export const SPOTLIGHT_TAG_MAX = 40

export type HomepageSpotlightSettings = {
  spotlightEnabled: boolean
  spotlightTitle: string
  spotlightTag: string
}

export const DEFAULT_HOMEPAGE_SPOTLIGHT: HomepageSpotlightSettings = {
  spotlightEnabled: true,
  spotlightTitle: DEFAULT_SPOTLIGHT_TITLE,
  spotlightTag: DEFAULT_SPOTLIGHT_TAG,
}

export type SpotlightTagSet = {
  tags?: string[] | null
  colorTags?: string[] | null
  vibeTags?: string[] | null
}

export type HomepageSpotlightDraft = HomepageSpotlightSettings

const SEASONAL_TAG_SET = new Set<string>(SEASONAL_TAGS)

export function normalizeSpotlightTitle(value: unknown): string {
  const title = String(value ?? '').trim()
  return title || DEFAULT_SPOTLIGHT_TITLE
}

export function normalizeSpotlightTag(value: unknown): string {
  return String(value ?? '').trim()
}

export function normalizeHomepageSpotlight(
  value?: Partial<HomepageSpotlightSettings> | null,
): HomepageSpotlightSettings {
  if (!value || typeof value !== 'object') return { ...DEFAULT_HOMEPAGE_SPOTLIGHT }
  return {
    spotlightEnabled: value.spotlightEnabled !== false,
    spotlightTitle: normalizeSpotlightTitle(value.spotlightTitle),
    spotlightTag:
      value.spotlightTag == null ? DEFAULT_SPOTLIGHT_TAG : normalizeSpotlightTag(value.spotlightTag),
  }
}

export function homepageSpotlightFromUnknown(value: unknown): HomepageSpotlightSettings {
  if (!value || typeof value !== 'object') return { ...DEFAULT_HOMEPAGE_SPOTLIGHT }
  const record = value as Record<string, unknown>
  return normalizeHomepageSpotlight({
    spotlightEnabled:
      typeof record.spotlightEnabled === 'boolean' ? record.spotlightEnabled : DEFAULT_HOMEPAGE_SPOTLIGHT.spotlightEnabled,
    spotlightTitle:
      typeof record.spotlightTitle === 'string' || record.spotlightTitle == null
        ? (record.spotlightTitle as string | null | undefined) ?? DEFAULT_SPOTLIGHT_TITLE
        : DEFAULT_SPOTLIGHT_TITLE,
    spotlightTag:
      typeof record.spotlightTag === 'string' || record.spotlightTag == null
        ? (record.spotlightTag as string | null | undefined) ?? DEFAULT_SPOTLIGHT_TAG
        : DEFAULT_SPOTLIGHT_TAG,
  })
}

export function homepageSpotlightSnapshot(settings: HomepageSpotlightDraft): string {
  return JSON.stringify({
    spotlightEnabled: Boolean(settings.spotlightEnabled),
    spotlightTitle: String(settings.spotlightTitle ?? ''),
    spotlightTag: String(settings.spotlightTag ?? ''),
  })
}

export function homepageSpotlightIsDirty(
  saved: HomepageSpotlightDraft,
  current: HomepageSpotlightDraft,
): boolean {
  return homepageSpotlightSnapshot(saved) !== homepageSpotlightSnapshot(current)
}

export function saveSpotlightDisabled(isDirty: boolean, isSaving: boolean): boolean {
  return !isDirty || isSaving
}

export function setHasSpotlightTag(set: SpotlightTagSet, tag: string): boolean {
  const needle = tag.trim().toLowerCase()
  if (!needle) return false
  const pools = [...(set.tags || []), ...(set.colorTags || []), ...(set.vibeTags || [])]
  return pools.some((item) => String(item).trim().toLowerCase() === needle)
}

function seasonalStudioTagMatch(set: SpotlightTagSet): boolean {
  return (set.tags || []).some((tag) => SEASONAL_TAG_SET.has(String(tag).trim().toLowerCase()))
}

export function matchSpotlightSets<T extends SpotlightTagSet>(sets: T[], tag: string): T[] {
  const needle = tag.trim()
  if (!needle) return sets
  const matched = sets.filter((set) => setHasSpotlightTag(set, needle))
  if (needle.toLowerCase() === DEFAULT_SPOTLIGHT_TAG && matched.length === 0) {
    return sets.filter((set) => seasonalStudioTagMatch(set))
  }
  return matched
}

export function homepageSpotlightSeeAllHref(tag: string): string {
  const needle = tag.trim()
  return needle ? `/lookbook?tag=${encodeURIComponent(needle)}` : '/lookbook'
}

export function homepageSpotlightSectionVisible(
  settings: Pick<HomepageSpotlightSettings, 'spotlightEnabled'>,
  sets: unknown[],
): boolean {
  return settings.spotlightEnabled !== false && sets.length > 0
}

export function collectCustomSpotlightTags(
  sets: Array<{ colorTags?: string[] | null; vibeTags?: string[] | null }>,
): string[] {
  const tags = new Map<string, string>()
  for (const set of sets) {
    for (const tag of [...(set.colorTags || []), ...(set.vibeTags || [])]) {
      const value = String(tag).trim()
      if (!value || isNailSetTag(value.toLowerCase())) continue
      const key = value.toLowerCase()
      if (!tags.has(key)) tags.set(key, value)
    }
  }
  return [...tags.values()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
}

export function countMatchingSpotlightSets(sets: SpotlightTagSet[], tag: string): number {
  return matchSpotlightSets(sets, tag).length
}

export function parseHomepageSpotlightPatch(body: unknown):
  | { ok: true; data: Partial<HomepageSpotlightSettings> }
  | { ok: false; error: string } {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Send the spotlight settings as JSON.' }
  }
  const record = body as Record<string, unknown>
  const data: Partial<HomepageSpotlightSettings> = {}

  if ('spotlightEnabled' in record) {
    if (typeof record.spotlightEnabled !== 'boolean') {
      return { ok: false, error: 'Show spotlight on homepage must be true or false.' }
    }
    data.spotlightEnabled = record.spotlightEnabled
  }

  if ('spotlightTitle' in record) {
    if (typeof record.spotlightTitle !== 'string') {
      return { ok: false, error: 'Spotlight title must be text.' }
    }
    const title = record.spotlightTitle.trim()
    if (title.length > SPOTLIGHT_TITLE_MAX) {
      return { ok: false, error: `Spotlight title must be ${SPOTLIGHT_TITLE_MAX} characters or fewer.` }
    }
    data.spotlightTitle = title
  }

  if ('spotlightTag' in record) {
    if (typeof record.spotlightTag !== 'string') {
      return { ok: false, error: 'Spotlight tag must be text.' }
    }
    const tag = record.spotlightTag.trim()
    if (tag.length > SPOTLIGHT_TAG_MAX) {
      return { ok: false, error: `Spotlight tag must be ${SPOTLIGHT_TAG_MAX} characters or fewer.` }
    }
    data.spotlightTag = tag
  }

  if (!Object.keys(data).length) {
    return { ok: false, error: 'Include at least one spotlight setting to save.' }
  }

  return { ok: true, data }
}

export function featuredLookbookTagSets(
  sets: Array<
    PublicLookbookSet | {
      featuredInLookbook?: boolean | null
      photos?: unknown[] | null
      tags?: string[] | null
      colorTags?: string[] | { tag?: string | null }[] | null
      vibeTags?: string[] | { tag?: string | null }[] | null
    }
  >,
): SpotlightTagSet[] {
  return sets
    .filter((set) => {
      if ('featuredInLookbook' in set && set.featuredInLookbook === false) return false
      if ('photos' in set && Array.isArray(set.photos) && set.photos.length === 0) return false
      return true
    })
    .map((set) => ({
      tags: Array.isArray(set.tags) ? set.tags.map((tag) => String(tag)) : [],
      colorTags: freeformTagList(set.colorTags),
      vibeTags: freeformTagList(set.vibeTags),
    }))
}

function freeformTagList(value: string[] | { tag?: string | null }[] | null | undefined): string[] {
  if (!value) return []
  return value
    .map((item) => (typeof item === 'string' ? item : item?.tag || ''))
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export const PRESET_SPOTLIGHT_TAGS = NAIL_SET_TAGS
