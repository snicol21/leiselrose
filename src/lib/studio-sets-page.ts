export const SETS_PAGE_SIZE = 20

export function studioSetsVisibleSlice<T>(sets: T[], visibleCount: number): T[] {
  return sets.slice(0, Math.max(0, visibleCount))
}

export function nextStudioSetsVisibleCount(
  current: number,
  matching: number,
  pageSize = SETS_PAGE_SIZE,
): number {
  return Math.min(Math.max(0, matching), Math.max(0, current) + pageSize)
}

export function studioSetsCountLabel(shown: number, matching: number, scoped: number): string {
  if (shown < matching) return `Showing ${shown} of ${scoped} sets`
  return `${matching} of ${scoped} sets`
}

export function studioSetsShowMoreLabel(remaining: number, pageSize = SETS_PAGE_SIZE): string {
  if (remaining <= 0) return ''
  if (remaining <= pageSize) {
    return remaining === 1 ? 'Show remaining 1 set' : `Show remaining ${remaining} sets`
  }
  return `Show ${pageSize} more sets (${remaining} left)`
}
