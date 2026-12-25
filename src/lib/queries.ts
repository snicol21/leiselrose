import type { NailSet } from '@/payload-types'
import { DEFAULT_AFTERCARE } from './constants'
import { getPayloadClient } from './payload'
import { toPublicLookbookSet, toPublicReceipt, type PublicLookbookSet, type PublicReceipt } from './privacy'

export type LookbookFilters = {
  q?: string
  shape?: string
  length?: string
  technique?: string
  tag?: string
}

function matchesKeyword(set: PublicLookbookSet, q: string): boolean {
  const haystack = [set.title, set.shape, set.length, set.technique, ...set.colorTags, ...set.vibeTags]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q.toLowerCase())
}

export async function getPublicLookbook(filters: LookbookFilters = {}): Promise<PublicLookbookSet[]> {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 1,
    limit: 200,
    sort: '-completedAt',
    where: { featuredInLookbook: { equals: true } },
  })

  let sets = result.docs
    .map((doc) => toPublicLookbookSet(doc as NailSet))
    .filter((set) => set.photos.length > 0)
  if (filters.shape) sets = sets.filter((set) => set.shape === filters.shape)
  if (filters.length) sets = sets.filter((set) => set.length === filters.length)
  if (filters.technique) sets = sets.filter((set) => set.technique === filters.technique)
  if (filters.tag) {
    const tag = filters.tag.toLowerCase()
    sets = sets.filter(
      (set) =>
        set.colorTags.some((item) => item.toLowerCase() === tag) ||
        set.vibeTags.some((item) => item.toLowerCase() === tag),
    )
  }
  if (filters.q?.trim()) sets = sets.filter((set) => matchesKeyword(set, filters.q!.trim()))
  return sets
}

export async function getPublicLookbookSet(id: string): Promise<PublicLookbookSet | null> {
  const payload = await getPayloadClient()
  try {
    const doc = await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })
    if (!doc?.featuredInLookbook) return null
    const set = toPublicLookbookSet(doc as NailSet)
    if (!set.photos.length) return null
    return set
  } catch {
    return null
  }
}

export async function getLeiselsPicks(): Promise<PublicLookbookSet[]> {
  const sets = await getPublicLookbook()
  const picks = sets.filter((set) => set.leiselsPick)
  return (picks.length ? picks : sets).slice(0, 8)
}

export async function getPublicReceipt(shareToken: string): Promise<PublicReceipt | null> {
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
  return toPublicReceipt(doc as NailSet, DEFAULT_AFTERCARE)
}

export function lookbookTags(sets: PublicLookbookSet[]): string[] {
  const tags = new Set<string>()
  for (const set of sets) {
    for (const tag of [...set.colorTags, ...set.vibeTags]) tags.add(tag)
  }
  return [...tags].sort((a, b) => a.localeCompare(b))
}
