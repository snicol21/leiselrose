import {
  filterLookbookSets,
  isLookbookMostLoved,
  lookbookFiltersFromSearchParams,
  lookbookSearchParams,
  type LookbookFilters,
} from '@/lib/lookbook-filters'
import { lookbookSetPath } from '@/lib/motion'
import type { PublicLookbookSet } from '@/lib/privacy'
import { sortMostLoved } from '@/lib/set-reaction-sort'

export function orderedLookbookSets(
  sets: PublicLookbookSet[],
  filters: LookbookFilters = {},
): PublicLookbookSet[] {
  const filtered = filterLookbookSets(sets, filters)
  return isLookbookMostLoved(filters) ? sortMostLoved(filtered) : filtered
}

export function lookbookFiltersFromRecord(
  params: Record<string, string | string[] | undefined>,
): LookbookFilters {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value) query.set(key, value)
    else if (Array.isArray(value) && value[0]) query.set(key, value[0])
  }
  return lookbookFiltersFromSearchParams(query)
}

export function lookbookNeighborHrefs(
  sets: PublicLookbookSet[],
  currentId: string,
  filters: LookbookFilters,
): { prevHref: string | null; nextHref: string | null; query: string } {
  const search = lookbookSearchParams(filters)
  const query = search.startsWith('?') ? search.slice(1) : search
  let ordered = orderedLookbookSets(sets, filters)
  if (!ordered.some((set) => String(set.id) === String(currentId))) {
    ordered = orderedLookbookSets(sets, {})
  }
  const index = ordered.findIndex((set) => String(set.id) === String(currentId))
  const prev = index > 0 ? ordered[index - 1] : null
  const next = index >= 0 && index < ordered.length - 1 ? ordered[index + 1] : null
  return {
    prevHref: prev ? lookbookSetPath(prev.id, query) : null,
    nextHref: next ? lookbookSetPath(next.id, query) : null,
    query,
  }
}
