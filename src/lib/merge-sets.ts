import { formatDate } from './analytics'
import { isNailSetTag, type NailSetTag } from './constants'
import { photoIdsOf, relationId } from './studio-sets'
import type { NailSet } from '@/payload-types'

export type MergeableSet = {
  id: number
  title: string
  notes: string
  paymentNotes: string
  completedAt: string
  shape: string
  length: string
  technique: string
  tags: string[]
  colorTags: string[]
  vibeTags: string[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  clientName?: string | null
  priceCents: number | null
  durationMinutes: number | null
  photoIds: number[]
  detailStripId: number | null
}

export type MergedSetPayload = {
  title: string
  notes: string
  paymentNotes: string
  completedAt: string
  shape: string | null
  length: string | null
  technique: string | null
  tags: NailSetTag[]
  colorTags: { tag: string }[]
  vibeTags: { tag: string }[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  priceCents: number
  durationMinutes: number | null
  photoIds: number[]
  detailStripId: number | null
}

export type MergeCandidate = {
  id: number
  title: string
  notes: string
  paymentNotes: string
  completedAt: string
  clientId: number | null
  clientName: string | null
  priceCents: number
  photoCount: number
  photoUrl: string | null
  photoAlt: string | null
}

export type MergeCandidateGroup = {
  title: string
  sets: MergeCandidate[]
}

export type StudioSetTriageFilter = 'all' | 'unassigned' | 'needs-photos'

export type StudioSetTriageRecord = {
  clientId: number | null
  photos: unknown[]
}

const GENERIC_VISIT_TITLES = new Set([
  'untitled',
  'nail set',
  'appointment',
  'paid visit',
  'client visit',
  'visit',
])

export function mergeableFromStudioSet(set: {
  id: number
  title: string
  notes: string
  paymentNotes: string
  completedAt: string
  shape: string
  length: string
  technique: string
  tags: string[]
  colorTags: string[]
  vibeTags: string[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  clientName: string | null
  priceCents: number
  durationMinutes: number | null
  photos: Array<{ id: number }>
  detailStrip: { id: number } | null
}): MergeableSet {
  return {
    id: set.id,
    title: set.title,
    notes: set.notes,
    paymentNotes: set.paymentNotes,
    completedAt: set.completedAt,
    shape: set.shape,
    length: set.length,
    technique: set.technique,
    tags: set.tags,
    colorTags: set.colorTags,
    vibeTags: set.vibeTags,
    featuredInLookbook: set.featuredInLookbook,
    leiselsPick: set.leiselsPick,
    clientId: set.clientId,
    clientName: set.clientName,
    priceCents: set.priceCents,
    durationMinutes: set.durationMinutes,
    photoIds: set.photos.map((photo) => photo.id),
    detailStripId: set.detailStrip?.id ?? null,
  }
}

export function mergeableFromNailSet(
  set: NailSet,
  extras?: { clientName?: string | null; colorTags?: string[]; vibeTags?: string[] },
): MergeableSet {
  return {
    id: set.id,
    title: set.title,
    notes: set.notes || '',
    paymentNotes: set.paymentNotes || '',
    completedAt: set.completedAt,
    shape: set.shape || '',
    length: set.length || '',
    technique: set.technique || '',
    tags: (set.tags || []).filter(isNailSetTag),
    colorTags: extras?.colorTags || [],
    vibeTags: extras?.vibeTags || [],
    featuredInLookbook: Boolean(set.featuredInLookbook),
    leiselsPick: Boolean(set.leiselsPick),
    clientId: relationId(set.client),
    clientName: extras?.clientName ?? null,
    priceCents: set.priceCents ?? 0,
    durationMinutes: set.durationMinutes ?? null,
    photoIds: photoIdsOf(set),
    detailStripId: relationId(set.detailStripImage),
  }
}

export function toMergeCandidate(set: {
  id: number
  title: string
  notes: string
  paymentNotes: string
  completedAt: string
  clientId: number | null
  clientName: string | null
  priceCents: number
  photos: Array<{ url: string; alt: string }>
}): MergeCandidate {
  const photo = set.photos[0]
  return {
    id: set.id,
    title: set.title,
    notes: set.notes,
    paymentNotes: set.paymentNotes,
    completedAt: set.completedAt,
    clientId: set.clientId,
    clientName: set.clientName,
    priceCents: set.priceCents,
    photoCount: set.photos.length,
    photoUrl: photo?.url || null,
    photoAlt: photo?.alt || set.title,
  }
}

export function parseSourceSetId(value: unknown, targetId: number): { id?: number; error?: string } {
  const id = relationId(value)
  if (id == null) return { error: 'Choose another set to merge.' }
  if (id === targetId) return { error: 'Choose a different set to merge.' }
  return { id }
}

export function isUnassignedSet(set: { clientId: number | null }): boolean {
  return set.clientId == null
}

export function needsPhotos(set: { photos?: unknown[]; photoIds?: unknown[]; photoCount?: number }): boolean {
  if (typeof set.photoCount === 'number') return set.photoCount === 0
  if (Array.isArray(set.photos)) return set.photos.length === 0
  if (Array.isArray(set.photoIds)) return set.photoIds.length === 0
  return true
}

export function matchesStudioSetTriage(set: StudioSetTriageRecord, filter: StudioSetTriageFilter): boolean {
  if (filter === 'unassigned') return isUnassignedSet(set)
  if (filter === 'needs-photos') return needsPhotos(set)
  return true
}

export function studioSetTriageCounts(sets: StudioSetTriageRecord[]): {
  all: number
  unassigned: number
  needsPhotos: number
} {
  return {
    all: sets.length,
    unassigned: sets.filter((set) => isUnassignedSet(set)).length,
    needsPhotos: sets.filter((set) => needsPhotos(set)).length,
  }
}

export function filterStudioSets<T extends StudioSetTriageRecord>(
  sets: T[],
  filter: StudioSetTriageFilter,
): T[] {
  return sets.filter((set) => matchesStudioSetTriage(set, filter))
}

function priceOf(set: MergeableSet): number {
  return set.priceCents || 0
}

function hasClientOrPayment(set: MergeableSet): boolean {
  return set.clientId != null || priceOf(set) > 0
}

function isUnassignedPhotoSet(set: MergeableSet): boolean {
  return set.clientId == null && priceOf(set) <= 0
}

function isGenericVisitTitle(title: string, clientName?: string | null): boolean {
  const trimmed = title.trim()
  if (!trimmed) return true
  if (clientName && trimmed.toLowerCase() === clientName.trim().toLowerCase()) return true
  if (GENERIC_VISIT_TITLES.has(trimmed.toLowerCase())) return true
  if (/\bvisit\b/i.test(trimmed)) return true
  return false
}

function hasDescriptivePhotoTitle(set: MergeableSet): boolean {
  return set.photoIds.length > 0 && Boolean(set.title.trim()) && !isGenericVisitTitle(set.title, set.clientName)
}

function pickTitle(target: MergeableSet, source: MergeableSet): string {
  const sourceTitle = source.title.trim()
  if (target.photoIds.length === 0 && source.photoIds.length > 0 && sourceTitle) {
    return sourceTitle
  }

  const targetGenericVisit = target.photoIds.length === 0 && isGenericVisitTitle(target.title, target.clientName)
  const sourceGenericVisit = source.photoIds.length === 0 && isGenericVisitTitle(source.title, source.clientName)

  if (hasDescriptivePhotoTitle(source) && targetGenericVisit && sourceTitle) return sourceTitle
  if (hasDescriptivePhotoTitle(target) && sourceGenericVisit) return target.title
  return target.title
}

function pickCompletedAt(target: MergeableSet, source: MergeableSet): string {
  if (hasClientOrPayment(target) && isUnassignedPhotoSet(source)) return target.completedAt
  if (hasClientOrPayment(source) && isUnassignedPhotoSet(target)) return source.completedAt
  return target.completedAt
}

function pickPriceCents(target: MergeableSet, source: MergeableSet): number {
  if (priceOf(target) > 0) return priceOf(target)
  if (priceOf(source) > 0) return priceOf(source)
  if (target.priceCents == null && source.priceCents == null) return 0
  return target.priceCents ?? source.priceCents ?? 0
}

function joinNotes(targetValue: string, sourceValue: string): string {
  const target = targetValue.trim()
  const source = sourceValue.trim()
  if (target && source && target !== source) return `${target}\n${source}`
  return target || source
}

function uniquePhotoIds(target: MergeableSet, source: MergeableSet): number[] {
  const ordered = target.photoIds.length ? [...target.photoIds, ...source.photoIds] : [...source.photoIds]
  const seen = new Set<number>()
  const ids: number[] = []
  for (const id of ordered) {
    if (seen.has(id)) continue
    seen.add(id)
    ids.push(id)
  }
  return ids
}

function unionTags(target: string[], source: string[]): NailSetTag[] {
  const seen = new Set<string>()
  const tags: NailSetTag[] = []
  for (const tag of [...target, ...source]) {
    if (!isNailSetTag(tag) || seen.has(tag)) continue
    seen.add(tag)
    tags.push(tag)
  }
  return tags
}

function unionFreeformTags(target: string[], source: string[]): { tag: string }[] {
  const seen = new Set<string>()
  const tags: { tag: string }[] = []
  for (const raw of [...target, ...source]) {
    const tag = raw.trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    tags.push({ tag })
  }
  return tags
}

function filled(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

export function mergeSets(target: MergeableSet, source: MergeableSet): MergedSetPayload {
  return {
    title: pickTitle(target, source),
    notes: joinNotes(target.notes, source.notes),
    paymentNotes: joinNotes(target.paymentNotes, source.paymentNotes),
    completedAt: pickCompletedAt(target, source),
    shape: filled(target.shape) || filled(source.shape),
    length: filled(target.length) || filled(source.length),
    technique: filled(target.technique) || filled(source.technique),
    tags: unionTags(target.tags, source.tags),
    colorTags: unionFreeformTags(target.colorTags, source.colorTags),
    vibeTags: unionFreeformTags(target.vibeTags, source.vibeTags),
    featuredInLookbook: Boolean(target.featuredInLookbook || source.featuredInLookbook),
    leiselsPick: Boolean(target.leiselsPick || source.leiselsPick),
    clientId: target.clientId ?? source.clientId,
    priceCents: pickPriceCents(target, source),
    durationMinutes: target.durationMinutes ?? source.durationMinutes,
    photoIds: uniquePhotoIds(target, source),
    detailStripId: target.detailStripId ?? source.detailStripId,
  }
}

export function mergeCandidateMatchesQuery(set: MergeCandidate, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    set.title,
    set.clientName || 'unassigned',
    formatDate(set.completedAt),
    set.completedAt.slice(0, 10),
    set.notes,
    set.paymentNotes,
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(needle)
}

export function groupMergeCandidates(
  current: { id: number; clientId: number | null; photoCount: number },
  sets: MergeCandidate[],
  query = '',
): MergeCandidateGroup[] {
  const visible = sets.filter((set) => set.id !== current.id && mergeCandidateMatchesQuery(set, query))

  if (current.photoCount === 0) {
    const unassignedPhotos = visible.filter((set) => set.clientId == null && set.photoCount > 0)
    const other = visible.filter((set) => !(set.clientId == null && set.photoCount > 0))
    return [
      { title: 'Unassigned photo sets', sets: unassignedPhotos },
      { title: 'Other sets', sets: other },
    ]
  }

  if (current.clientId == null) {
    return [
      {
        title: 'Photo-less client visits',
        sets: visible.filter((set) => set.clientId != null && set.photoCount === 0),
      },
      {
        title: 'Other client visits',
        sets: visible.filter((set) => set.clientId != null && set.photoCount > 0),
      },
      {
        title: 'Other sets',
        sets: visible.filter((set) => set.clientId == null),
      },
    ]
  }

  return [
    {
      title: 'Suggested matches',
      sets: visible.filter((set) => set.clientId === current.clientId || set.clientId == null),
    },
    {
      title: 'Other sets',
      sets: visible.filter((set) => set.clientId != null && set.clientId !== current.clientId),
    },
  ]
}
