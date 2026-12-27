import { lookbookSetCountLabel } from './lookbook-filters'

export const LOOKBOOK_PAGE_SIZE = 24

export function lookbookVisibleSlice<T>(sets: T[], visibleCount: number): T[] {
  return sets.slice(0, Math.max(0, visibleCount))
}

export function nextLookbookVisibleCount(
  current: number,
  matching: number,
  pageSize = LOOKBOOK_PAGE_SIZE,
): number {
  return Math.min(Math.max(0, matching), Math.max(0, current) + pageSize)
}

export function lookbookPagedCountLabel(
  shown: number,
  matching: number,
  total: number,
  filtered: boolean,
): string {
  if (shown < matching) return `Showing ${shown} of ${matching} sets`
  return lookbookSetCountLabel(matching, total, filtered)
}

export function lookbookShowMoreLabel(remaining: number, pageSize = LOOKBOOK_PAGE_SIZE): string {
  if (remaining <= 0) return ''
  if (remaining <= pageSize) {
    return remaining === 1 ? 'Show remaining 1 set' : `Show remaining ${remaining} sets`
  }
  return `Show ${pageSize} more sets (${remaining} left)`
}
