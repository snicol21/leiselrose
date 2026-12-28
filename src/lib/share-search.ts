export const SHARE_SEARCH_HEADER = 'x-leisel-search'

export function shareTokenFromSearchHeader(value: string | null): string | undefined {
  if (!value) return undefined
  const query = value.startsWith('?') ? value.slice(1) : value
  const token = new URLSearchParams(query).get('share')
  return token || undefined
}
