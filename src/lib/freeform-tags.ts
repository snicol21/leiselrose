export function parseTags(value: FormDataEntryValue | string | null): { tag: string }[] {
  return String(value || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => ({ tag }))
}

export function freeformTagsOf(
  value: string[] | { tag?: string | null }[] | null | undefined,
): string[] {
  if (!value) return []
  return value
    .map((item) => (typeof item === 'string' ? item : item?.tag || ''))
    .map((tag) => tag.trim())
    .filter(Boolean)
}
