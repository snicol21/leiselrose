import { describe, expect, it } from 'vitest'
import {
  shouldAdoptExternalUrlSearchValue,
  trimmedUrlSearchValue,
} from '../../src/lib/url-search-input'
import { lookbookSearchParams } from '../../src/lib/lookbook-filters'
import { studioSmsFilterHref } from '../../src/lib/studio-sms-log'

function typeIntoLocalSearch(typed: string, options?: { echoTrimmedUrl?: boolean }) {
  let localValue = ''
  let urlValue = ''
  let pendingCommit: string | null = null
  const snapshots: string[] = []

  for (const char of typed) {
    localValue += char
    snapshots.push(localValue)
    if (options?.echoTrimmedUrl) {
      pendingCommit = trimmedUrlSearchValue(localValue)
      urlValue = pendingCommit
      if (
        shouldAdoptExternalUrlSearchValue({
          localValue,
          urlValue,
          pendingCommit,
        })
      ) {
        localValue = urlValue
      }
      pendingCommit = null
    }
  }

  pendingCommit = trimmedUrlSearchValue(localValue)
  urlValue = pendingCommit
  if (
    shouldAdoptExternalUrlSearchValue({
      localValue,
      urlValue,
      pendingCommit,
    })
  ) {
    localValue = urlValue
  }

  return { localValue, urlValue, snapshots }
}

describe('URL search input sync', () => {
  it('keeps every character while typing pink chrome, including the space', () => {
    const typed = typeIntoLocalSearch('pink chrome', { echoTrimmedUrl: true })
    expect(typed.snapshots).toEqual([
      'p',
      'pi',
      'pin',
      'pink',
      'pink ',
      'pink c',
      'pink ch',
      'pink chr',
      'pink chro',
      'pink chrom',
      'pink chrome',
    ])
    expect(typed.localValue).toBe('pink chrome')
    expect(typed.urlValue).toBe('pink chrome')
  })

  it('does not clobber a trailing space when the URL stores the trimmed query', () => {
    expect(
      shouldAdoptExternalUrlSearchValue({
        localValue: 'pink ',
        urlValue: 'pink',
        pendingCommit: 'pink',
      }),
    ).toBe(false)
    expect(
      shouldAdoptExternalUrlSearchValue({
        localValue: 'pink ',
        urlValue: 'pink',
        pendingCommit: null,
      }),
    ).toBe(false)
  })

  it('adopts back, forward, clear, and reset when the URL changes externally', () => {
    expect(
      shouldAdoptExternalUrlSearchValue({
        localValue: 'pink chrome',
        urlValue: '',
        pendingCommit: null,
      }),
    ).toBe(true)
    expect(
      shouldAdoptExternalUrlSearchValue({
        localValue: 'pink chrome',
        urlValue: 'almond',
        pendingCommit: null,
      }),
    ).toBe(true)
    expect(
      shouldAdoptExternalUrlSearchValue({
        localValue: 'pink chrome',
        urlValue: 'pink chrome',
        pendingCommit: 'pink chrome',
      }),
    ).toBe(false)
  })

  it('trims only the URL param for lookbook and SMS search', () => {
    expect(lookbookSearchParams({ q: 'pink chrome' })).toBe('?q=pink+chrome')
    expect(lookbookSearchParams({ q: 'pink chrome ' })).toBe('?q=pink+chrome')
    expect(studioSmsFilterHref({ kind: null, status: null, q: 'pink chrome ' })).toBe(
      '/studio/sms?q=pink+chrome',
    )
  })
})
