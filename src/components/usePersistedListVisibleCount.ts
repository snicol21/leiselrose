'use client'

import { useState, useSyncExternalStore } from 'react'
import {
  readListVisibleCount,
  rememberListVisibleCount,
  restoredVisibleCount,
  sessionStorageOrNull,
} from '@/lib/list-visible-count'

const LIST_VISIBLE_COUNT_EVENT = 'lr-list-visible-count'

function subscribeListVisibleCount(onStoreChange: () => void) {
  window.addEventListener(LIST_VISIBLE_COUNT_EVENT, onStoreChange)
  return () => window.removeEventListener(LIST_VISIBLE_COUNT_EVENT, onStoreChange)
}

function notifyListVisibleCount() {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new Event(LIST_VISIBLE_COUNT_EVENT))
}

export function usePersistedListVisibleCount(
  storageKey: string,
  pageSize: number,
  matchingCount: number,
) {
  const storedCount = useSyncExternalStore(
    subscribeListVisibleCount,
    () =>
      restoredVisibleCount(
        readListVisibleCount(sessionStorageOrNull(), storageKey, pageSize),
        matchingCount,
        pageSize,
      ),
    () => pageSize,
  )
  const [overrideCount, setOverrideCount] = useState<number | null>(null)
  const [seenKey, setSeenKey] = useState(storageKey)

  if (storageKey !== seenKey) {
    setSeenKey(storageKey)
    setOverrideCount(null)
  }

  const visibleCount = overrideCount ?? storedCount

  function expandVisibleCount(nextCount: number) {
    const next = restoredVisibleCount(nextCount, matchingCount, pageSize)
    setOverrideCount(next)
    rememberListVisibleCount(sessionStorageOrNull(), storageKey, next, pageSize)
    notifyListVisibleCount()
  }

  return { visibleCount, expandVisibleCount }
}
