export function freeformTagsOf(
  value: string[] | { tag?: string | null }[] | null | undefined,
): string[] {
  if (!value) return []
  return value
    .map((item) => (typeof item === 'string' ? item : item?.tag || ''))
    .map((tag) => tag.trim())
    .filter(Boolean)
}
