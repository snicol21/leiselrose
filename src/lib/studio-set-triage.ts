export type StudioSetTriageFilter = 'all' | 'unassigned' | 'needs-photos'

export type StudioSetTriageRecord = {
  clientId: number | null
  photos: unknown[]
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
