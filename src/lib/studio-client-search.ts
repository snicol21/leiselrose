import { getFullName } from './names'

export type SearchableClient = {
  displayName: string
  firstName?: string | null
  lastName?: string | null
  email?: string | null
  phone?: string | null
}

export function clientMatchesQuery(client: SearchableClient, query: string): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    getFullName(client),
    client.displayName,
    client.firstName || '',
    client.lastName || '',
    client.email || '',
    client.phone || '',
  ]
    .join(' ')
    .toLowerCase()
  if (haystack.includes(needle)) return true
  const digits = needle.replace(/\D/g, '')
  if (digits && (client.phone || '').replace(/\D/g, '').includes(digits)) return true
  return false
}

export async function copyTextToClipboard(value: string): Promise<boolean> {
  if (!value) return false
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    return false
  }
  return false
}
