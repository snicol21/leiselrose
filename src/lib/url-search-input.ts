export const URL_SEARCH_DEBOUNCE_MS = 220

export function trimmedUrlSearchValue(value: string): string {
  return value.trim()
}

export function shouldAdoptExternalUrlSearchValue(input: {
  localValue: string
  urlValue: string
  pendingCommit: string | null
}): boolean {
  const urlValue = trimmedUrlSearchValue(input.urlValue)
  if (input.pendingCommit !== null && urlValue === input.pendingCommit) return false
  if (trimmedUrlSearchValue(input.localValue) === urlValue) return false
  return true
}
