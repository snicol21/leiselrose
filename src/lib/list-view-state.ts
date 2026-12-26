export type ListViewState = 'loading' | 'error' | 'empty' | 'ready'

export function resolveListViewState({
  loaded,
  error,
  count,
}: {
  loaded: boolean
  error?: string | null
  count: number
}): ListViewState {
  if (!loaded) return 'loading'
  if (error) return 'error'
  if (count < 1) return 'empty'
  return 'ready'
}
