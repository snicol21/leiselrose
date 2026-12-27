export const STALE_CLIENT_UPDATE_ERROR =
  'This client was updated in another window. Reload and try again.'

export const STALE_SET_UPDATE_ERROR = 'This set was updated in another window. Reload and try again.'

export const STALE_SET_LINK_ERROR = 'This set was just linked by someone else. Refresh and try again.'

export function updatedAtMatches(current: string | null | undefined, expected: unknown): boolean {
  if (!current) return false
  const raw = String(expected ?? '').trim()
  if (!raw) return false
  const currentMs = new Date(current).getTime()
  const expectedMs = new Date(raw).getTime()
  if (Number.isNaN(currentMs) || Number.isNaN(expectedMs)) return raw === current
  return currentMs === expectedMs
}
