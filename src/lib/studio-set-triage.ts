export type StudioSetTriageFilter = 'all' | 'unassigned' | 'needs-photos'

export type StudioSetTriageRecord = {
  clientId: number | null
  photos: unknown[]
}

function isUnassignedSet(set: { clientId: number | null }): boolean {
  return set.clientId == null
}

function needsPhotos(set: { photos?: unknown[]; photoIds?: unknown[]; photoCount?: number }): boolean {
  if (typeof set.photoCount === 'number') return set.photoCount === 0
  if (Array.isArray(set.photos)) return set.photos.length === 0
  if (Array.isArray(set.photoIds)) return set.photoIds.length === 0
  return true
}

function matchesStudioSetTriage(set: StudioSetTriageRecord, filter: StudioSetTriageFilter): boolean {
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

export function resolveStudioSetTriageFilter(
  filter: StudioSetTriageFilter,
  counts: { unassigned: number; needsPhotos: number },
): StudioSetTriageFilter {
  if (filter === 'unassigned' && counts.unassigned === 0) return 'all'
  if (filter === 'needs-photos' && counts.needsPhotos === 0) return 'all'
  return filter
}

export function toggleStudioSetTriageFilter(
  current: StudioSetTriageFilter,
  next: StudioSetTriageFilter,
): StudioSetTriageFilter {
  if (next === 'all' || current === next) return 'all'
  return next
}

export function studioSetCleanupChips(
  filter: StudioSetTriageFilter,
  counts: { all: number; unassigned: number; needsPhotos: number },
): Array<{ id: StudioSetTriageFilter; label: string }> {
  const showUnassigned = counts.unassigned > 0 || filter === 'unassigned'
  const showNeedsPhotos = counts.needsPhotos > 0 || filter === 'needs-photos'
  if (!showUnassigned && !showNeedsPhotos) return []
  const chips: Array<{ id: StudioSetTriageFilter; label: string }> = [
    { id: 'all', label: `All (${counts.all})` },
  ]
  if (showUnassigned) chips.push({ id: 'unassigned', label: `Unassigned (${counts.unassigned})` })
  if (showNeedsPhotos) chips.push({ id: 'needs-photos', label: `Needs photos (${counts.needsPhotos})` })
  return chips
}
