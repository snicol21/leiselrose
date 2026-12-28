'use client'

import { useEffect, useRef, useState } from 'react'
import {
  URL_SEARCH_DEBOUNCE_MS,
  shouldAdoptExternalUrlSearchValue,
  trimmedUrlSearchValue,
} from '@/lib/url-search-input'

export function useUrlSearchInput(
  urlValue: string,
  commit: (trimmed: string) => void,
  debounceMs = URL_SEARCH_DEBOUNCE_MS,
) {
  const [value, setValue] = useState(urlValue)
  const pendingCommitRef = useRef<string | null>(null)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const commitRef = useRef(commit)
  const valueRef = useRef(value)

  useEffect(() => {
    commitRef.current = commit
  }, [commit])

  function clearTimer() {
    if (timerRef.current == null) return
    clearTimeout(timerRef.current)
    timerRef.current = null
  }

  useEffect(() => {
    const pendingCommit = pendingCommitRef.current
    const adopt = shouldAdoptExternalUrlSearchValue({
      localValue: valueRef.current,
      urlValue,
      pendingCommit,
    })
    if (pendingCommit !== null && trimmedUrlSearchValue(urlValue) === pendingCommit) {
      pendingCommitRef.current = null
    }
    if (!adopt) return
    clearTimer()
    pendingCommitRef.current = null
    valueRef.current = urlValue
    setValue(urlValue)
  }, [urlValue])

  useEffect(() => () => clearTimer(), [])

  function onChange(next: string) {
    valueRef.current = next
    setValue(next)
    clearTimer()
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      const trimmed = trimmedUrlSearchValue(next)
      pendingCommitRef.current = trimmed
      commitRef.current(trimmed)
    }, debounceMs)
  }

  function replaceValue(next: string) {
    clearTimer()
    valueRef.current = next
    setValue(next)
    const trimmed = trimmedUrlSearchValue(next)
    pendingCommitRef.current = trimmed
    commitRef.current(trimmed)
  }

  return { value, onChange, replaceValue }
}
