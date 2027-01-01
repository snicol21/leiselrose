import { unstable_cache } from 'next/cache'
import { cache } from 'react'
import type { NailSet } from '@/payload-types'
import { DEFAULT_AFTERCARE } from './constants'
import { isVideoMedia } from './media'
import {
  DEFAULT_HOMEPAGE_SPOTLIGHT,
  homepageSpotlightSeeAllHref,
  matchSpotlightSets,
  type HomepageSpotlightSettings,
} from './homepage-spotlight'
import { readHomepageSpotlight } from './homepage-spotlight-store'
import { filterLookbookSets, type LookbookFilters } from './lookbook-filters'
import { getPayloadClient } from './payload'
import { LOOKBOOK_CACHE_TAG } from './cache-tags'
import { attachLookbookReactions } from './set-reaction-store'
import {
  omitMissingLookbookRenditions,
  omitMissingReceiptRendition,
  omitMissingSetRenditions,
} from './omit-missing-renditions'
import {
  toPublicLookbookSet,
  toPublicReceipt,
  toPublicShareSet,
  type PublicLookbookSet,
  type PublicReceipt,
  type PublicShareSet,
} from './privacy'

export type { LookbookFilters }

const LOOKBOOK_SET_LIMIT = 2000
const EMPTY_LOOKBOOK_FILTERS: LookbookFilters = {}

function lookbookCardPhotos(set: PublicLookbookSet): PublicLookbookSet {
  if (set.photos.length <= 1) return set
  const cover = set.photos[0]
  if (!cover) return set
  const still = set.photos.find((photo) => !isVideoMedia(photo))
  const photos = still && still !== cover ? [cover, still] : [cover]
  return { ...set, photos }
}

async function fetchPublicLookbookSets(): Promise<PublicLookbookSet[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 1,
    limit: LOOKBOOK_SET_LIMIT,
    sort: '-completedAt',
    where: { featuredInLookbook: { equals: true } },
  })

  const sets = result.docs
    .map((doc) => lookbookCardPhotos(toPublicLookbookSet(doc as NailSet)))
    .filter((set) => set.photos.length > 0)
  return omitMissingLookbookRenditions(sets)
}

const getCachedPublicLookbookSets = unstable_cache(fetchPublicLookbookSets, ['public-lookbook-sets'], {
  tags: [LOOKBOOK_CACHE_TAG],
  revalidate: 3600,
})

const loadPublicLookbookSets = cache(async (): Promise<PublicLookbookSet[]> => {
  if (!process.env.NEXT_RUNTIME) return fetchPublicLookbookSets()
  return getCachedPublicLookbookSets()
})

export const getPublicLookbook = cache(async (
  filters: LookbookFilters = EMPTY_LOOKBOOK_FILTERS,
  options?: { personalized?: boolean },
): Promise<PublicLookbookSet[]> => {
  const sets = await loadPublicLookbookSets()
  const filtered = filterLookbookSets(sets, filters)
  if (options?.personalized === false) {
    return attachLookbookReactions(filtered, { userId: null, visitorId: null })
  }
  return attachLookbookReactions(filtered)
})

export const getPublicShareSet = cache(async (
  id: string,
  shareToken?: string | null,
): Promise<PublicShareSet | null> => {
  const payload = await getPayloadClient()
  try {
    const doc = await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })
    if (!doc) return null
    const token = String(shareToken || '').trim()
    const tokenMatches = Boolean(token) && token === doc.receiptShareToken
    if (!doc.featuredInLookbook && !tokenMatches) return null
    const set = await omitMissingSetRenditions(
      toPublicShareSet(doc as NailSet, tokenMatches ? `/sets/${doc.id}?share=${token}` : `/sets/${doc.id}`),
    )
    if (!set.photos.length) return null
    const [withReactions] = await attachLookbookReactions([set])
    return withReactions || set
  } catch {
    return null
  }
})

export const getPublicLookbookSet = cache(async (id: string): Promise<PublicLookbookSet | null> => {
  const payload = await getPayloadClient()
  try {
    const doc = await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })
    if (!doc?.featuredInLookbook) return null
    const set = await omitMissingSetRenditions(toPublicLookbookSet(doc as NailSet))
    if (!set.photos.length) return null
    const [withReactions] = await attachLookbookReactions([set])
    return withReactions || set
  } catch {
    return null
  }
})

export async function getLeiselsPicks(
  options?: { personalized?: boolean },
): Promise<PublicLookbookSet[]> {
  const sets = await getPublicLookbook(EMPTY_LOOKBOOK_FILTERS, options)
  const picks = sets.filter((set) => set.leiselsPick)
  return (picks.length ? picks : sets).slice(0, 8)
}

export async function getHomepageSpotlightSettings(): Promise<HomepageSpotlightSettings> {
  try {
    const payload = await getPayloadClient()
    return await readHomepageSpotlight(payload)
  } catch {
    return { ...DEFAULT_HOMEPAGE_SPOTLIGHT }
  }
}

export async function getHomepageSpotlight(
  options?: { personalized?: boolean },
): Promise<{
  settings: HomepageSpotlightSettings
  sets: PublicLookbookSet[]
  seeAllHref: string
}> {
  const settings = await getHomepageSpotlightSettings()
  if (!settings.spotlightEnabled) {
    return { settings, sets: [], seeAllHref: homepageSpotlightSeeAllHref(settings.spotlightTag) }
  }
  const sets = matchSpotlightSets(
    await getPublicLookbook(EMPTY_LOOKBOOK_FILTERS, options),
    settings.spotlightTag,
  ).slice(0, 8)
  return {
    settings,
    sets,
    seeAllHref: homepageSpotlightSeeAllHref(settings.spotlightTag),
  }
}

export const getPublicReceipt = cache(async (shareToken: string): Promise<PublicReceipt | null> => {
  if (!shareToken || shareToken.length < 16) return null
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 1,
    limit: 1,
    where: { receiptShareToken: { equals: shareToken } },
  })
  const doc = result.docs[0]
  if (!doc) return null
  return omitMissingReceiptRendition(toPublicReceipt(doc as NailSet, DEFAULT_AFTERCARE))
})

export function lookbookColorTags(sets: PublicLookbookSet[]): string[] {
  const tags = new Set<string>()
  for (const set of sets) {
    for (const tag of set.colorTags) tags.add(tag)
  }
  return [...tags].sort((a, b) => a.localeCompare(b))
}
