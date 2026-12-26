import { describe, expect, it } from 'vitest'
import { resolveListViewState } from '../../src/lib/list-view-state'

describe('resolveListViewState', () => {
  it('stays in loading until the first fetch settles', () => {
    expect(resolveListViewState({ loaded: false, count: 0 })).toBe('loading')
    expect(resolveListViewState({ loaded: false, error: 'Could not load', count: 0 })).toBe('loading')
  })

  it('treats a failed fetch as an error instead of an empty list', () => {
    expect(resolveListViewState({ loaded: true, error: 'Could not load sets.', count: 0 })).toBe('error')
  })

  it('shows empty only after a successful load with no items', () => {
    expect(resolveListViewState({ loaded: true, count: 0 })).toBe('empty')
  })

  it('shows ready content when items are present', () => {
    expect(resolveListViewState({ loaded: true, count: 3 })).toBe('ready')
  })
})
