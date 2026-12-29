// Client-safe reaction helpers. Keep this file free of server-only imports:
// src/lib/set-reactions.ts imports node:crypto, and importing it from a client
// component pulled the browser crypto polyfill (about 400 KB) into public pages.
export type HeartedSetSortable = {
  heartCount?: number | null
  completedAt?: string | null
}

export function sortMostLoved<T extends HeartedSetSortable>(sets: T[]): T[] {
  return [...sets].sort((a, b) => {
    const countDiff = (b.heartCount || 0) - (a.heartCount || 0)
    if (countDiff) return countDiff
    return new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime()
  })
}

export function getMostLovedSets<T extends HeartedSetSortable>(sets: T[], limit = 8): T[] {
  const loved = sets.filter((set) => (set.heartCount || 0) >= 1)
  return sortMostLoved(loved).slice(0, Math.max(0, limit))
}

export function publicHeartCountLabel(count: number): string | null {
  return count >= 1 ? String(count) : null
}
