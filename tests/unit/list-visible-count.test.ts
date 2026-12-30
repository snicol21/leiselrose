import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  LIST_LOADED_PAGE_MAX,
  clampListLoadedPage,
  listLoadedPageStorageKey,
  listPagesToFetch,
  listVisibleCountStorageKey,
  readListLoadedPage,
  readListVisibleCount,
  rememberListLoadedPage,
  rememberListVisibleCount,
  restoredVisibleCount,
  studioActivityListScope,
  studioSetsListScope,
  type SessionStorageLike,
} from '../../src/lib/list-visible-count'
import { LOOKBOOK_PAGE_SIZE, lookbookVisibleSlice } from '../../src/lib/lookbook-page'
import {
  SETS_PAGE_SIZE,
  studioSetsVisibleSlice,
} from '../../src/lib/studio-sets-page'

const ROOT = path.resolve(__dirname, '../..')
const SETS_BROWSER = readFileSync(path.join(ROOT, 'src/components/StudioSetsBrowser.tsx'), 'utf8')
const LOOKBOOK_BROWSER = readFileSync(path.join(ROOT, 'src/components/LookbookBrowser.tsx'), 'utf8')
const ACTIVITY_BROWSER = readFileSync(path.join(ROOT, 'src/components/StudioActivityBrowser.tsx'), 'utf8')
const HOOK = readFileSync(path.join(ROOT, 'src/components/usePersistedListVisibleCount.ts'), 'utf8')

function memoryStorage(initial: Record<string, string> = {}): SessionStorageLike & { data: Record<string, string> } {
  const data = { ...initial }
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? (data[key] ?? null) : null
    },
    setItem(key, value) {
      data[key] = value
    },
    removeItem(key) {
      delete data[key]
    },
  }
}

function throwingStorage(): SessionStorageLike {
  return {
    getItem() {
      throw new Error('denied')
    },
    setItem() {
      throw new Error('quota')
    },
    removeItem() {
      throw new Error('denied')
    },
  }
}

describe('list visible count persistence', () => {
  it('keys studio sets by pathname plus search, filter, sort, and client scope', () => {
    expect(listVisibleCountStorageKey('/studio/sets')).toBe('lr-list-visible:/studio/sets')
    expect(
      listVisibleCountStorageKey(
        '/studio/sets',
        studioSetsListScope({ clientId: 4, filter: 'unassigned', sort: 'loved', query: '  chrome  ' }),
      ),
    ).toBe('lr-list-visible:/studio/sets?clientId=4&filter=unassigned&sort=loved&q=chrome')
    expect(studioSetsListScope({ filter: 'all', sort: 'newest', query: '' })).toBe('')
  })

  it('keys lookbook by pathname plus the active query string', () => {
    expect(listVisibleCountStorageKey('/lookbook', '?shape=Almond&sort=loved')).toBe(
      'lr-list-visible:/lookbook?shape=Almond&sort=loved',
    )
  })

  it('restores an expanded studio sets window after leaving the list for an editor', () => {
    const storage = memoryStorage()
    const key = listVisibleCountStorageKey(
      '/studio/sets',
      studioSetsListScope({ filter: 'all', sort: 'newest', query: '' }),
    )
    const sets = Array.from({ length: 75 }, (_, index) => index + 1)

    expect(studioSetsVisibleSlice(sets, SETS_PAGE_SIZE)).toHaveLength(20)
    rememberListVisibleCount(storage, key, 40, SETS_PAGE_SIZE)

    const remounted = restoredVisibleCount(readListVisibleCount(storage, key, SETS_PAGE_SIZE), sets.length, SETS_PAGE_SIZE)
    expect(remounted).toBe(40)
    expect(studioSetsVisibleSlice(sets, remounted)).toHaveLength(40)
    expect(studioSetsVisibleSlice(sets, remounted)).toContain(21)
  })

  it('restores an expanded lookbook window after opening a set and returning', () => {
    const storage = memoryStorage()
    const key = listVisibleCountStorageKey('/lookbook', '')
    const sets = Array.from({ length: 75 }, (_, index) => index + 1)

    rememberListVisibleCount(storage, key, 48, LOOKBOOK_PAGE_SIZE)
    const remounted = restoredVisibleCount(
      readListVisibleCount(storage, key, LOOKBOOK_PAGE_SIZE),
      sets.length,
      LOOKBOOK_PAGE_SIZE,
    )
    expect(lookbookVisibleSlice(sets, remounted)).toHaveLength(48)
    expect(lookbookVisibleSlice(sets, remounted)).toContain(25)
  })

  it('keeps each filter key independent so a new search starts at page one', () => {
    const storage = memoryStorage()
    const allKey = listVisibleCountStorageKey(
      '/studio/sets',
      studioSetsListScope({ filter: 'all', sort: 'newest', query: '' }),
    )
    const searchKey = listVisibleCountStorageKey(
      '/studio/sets',
      studioSetsListScope({ filter: 'all', sort: 'newest', query: 'chrome' }),
    )
    rememberListVisibleCount(storage, allKey, 60, SETS_PAGE_SIZE)

    expect(readListVisibleCount(storage, searchKey, SETS_PAGE_SIZE)).toBe(SETS_PAGE_SIZE)
    expect(readListVisibleCount(storage, allKey, SETS_PAGE_SIZE)).toBe(60)
  })

  it('clamps a remembered count when the matching list shrinks', () => {
    expect(restoredVisibleCount(60, 25, SETS_PAGE_SIZE)).toBe(25)
    expect(restoredVisibleCount(12, 75, SETS_PAGE_SIZE)).toBe(SETS_PAGE_SIZE)
    expect(restoredVisibleCount(40, 0, SETS_PAGE_SIZE)).toBe(SETS_PAGE_SIZE)
  })

  it('ignores invalid stored values and sessionStorage failures', () => {
    const storage = memoryStorage({ 'lr-list-visible:/studio/sets': 'nope' })
    expect(readListVisibleCount(storage, 'lr-list-visible:/studio/sets', SETS_PAGE_SIZE)).toBe(SETS_PAGE_SIZE)
    expect(readListVisibleCount(throwingStorage(), 'lr-list-visible:/studio/sets', SETS_PAGE_SIZE)).toBe(
      SETS_PAGE_SIZE,
    )
    expect(() => rememberListVisibleCount(throwingStorage(), 'lr-list-visible:/studio/sets', 40, SETS_PAGE_SIZE)).not.toThrow()
    expect(readListVisibleCount(null, 'lr-list-visible:/studio/sets', SETS_PAGE_SIZE)).toBe(SETS_PAGE_SIZE)
  })

  it('drops the stored count when the list is back on the first page', () => {
    const storage = memoryStorage()
    const key = listVisibleCountStorageKey('/lookbook')
    rememberListVisibleCount(storage, key, 48, LOOKBOOK_PAGE_SIZE)
    rememberListVisibleCount(storage, key, LOOKBOOK_PAGE_SIZE, LOOKBOOK_PAGE_SIZE)
    expect(storage.data[key]).toBeUndefined()
  })
})

describe('activity load more persistence', () => {
  it('remembers the loaded page for each activity filter', () => {
    const storage = memoryStorage()
    const allKey = listLoadedPageStorageKey('/studio/activity', studioActivityListScope('all'))
    const clientsKey = listLoadedPageStorageKey('/studio/activity', studioActivityListScope('clients'))
    rememberListLoadedPage(storage, allKey, 3)
    expect(readListLoadedPage(storage, allKey)).toBe(3)
    expect(readListLoadedPage(storage, clientsKey)).toBe(1)
    expect(listPagesToFetch(2, 3)).toEqual([2, 3])
    expect(clampListLoadedPage(99)).toBe(LIST_LOADED_PAGE_MAX)
  })
})

describe('paginated list restore wiring', () => {
  it('hydrates studio sets and lookbook from sessionStorage after the first paint-safe layout pass', () => {
    expect(HOOK).toContain('useSyncExternalStore')
    expect(HOOK).toContain('() => pageSize')
    expect(HOOK).toContain('readListVisibleCount(sessionStorageOrNull(), storageKey, pageSize)')
    expect(HOOK).toContain('rememberListVisibleCount(sessionStorageOrNull(), storageKey, next, pageSize)')
    expect(HOOK).not.toContain('useState(() =>')
    expect(SETS_BROWSER).toContain('usePersistedListVisibleCount')
    expect(SETS_BROWSER).toContain("listVisibleCountStorageKey(\n    '/studio/sets'")
    expect(SETS_BROWSER).toContain('expandVisibleCount(nextStudioSetsVisibleCount(visibleCount, visible.length))')
    expect(LOOKBOOK_BROWSER).toContain('usePersistedListVisibleCount')
    expect(LOOKBOOK_BROWSER).toContain('listVisibleCountStorageKey(pathname, lookbookQuery)')
    expect(LOOKBOOK_BROWSER).toContain('expandVisibleCount(nextLookbookVisibleCount(visibleCount, visible.length))')
    expect(SETS_BROWSER).not.toContain('sessionStorage')
    expect(LOOKBOOK_BROWSER).toContain('rememberLookbookQuery(window.sessionStorage, lookbookQuery)')
  })

  it('rehydrates studio activity pages after Load more and a detail visit', () => {
    expect(ACTIVITY_BROWSER).toContain('readListLoadedPage(sessionStorageOrNull(), activityStorageKey(')
    expect(ACTIVITY_BROWSER).toContain('appendStudioActivityPages')
    expect(ACTIVITY_BROWSER).toContain('rememberListLoadedPage(sessionStorageOrNull(), activityStorageKey(filter), loadedPage.page)')
    expect(ACTIVITY_BROWSER).toContain('listPagesToFetch(base.page + 1, targetPage)')
  })
})
