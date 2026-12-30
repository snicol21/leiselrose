'use client'

import { useRouter } from 'next/navigation'
import { useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import styles from './StudioLookbookToggle.module.css'
import { readStudioResponse, studioNetworkErrorMessage } from '@/lib/studio-http'
import {
  LOOKBOOK_PHOTO_REQUIRED_HINT,
  LOOKBOOK_TOGGLE_ERROR,
  lookbookToggleDisabled,
  lookbookToggleLabel,
  lookbookTogglePatch,
  lookbookToggleShowsPhotoHint,
} from '@/lib/studio-lookbook'

function CheckIcon() {
  return (
    <svg className={styles.check} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M3.2 8.2 6.4 11.3 12.8 4.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function StudioLookbookToggle({
  setId,
  featuredInLookbook,
  photoCount,
  onChanged,
}: {
  setId: number
  featuredInLookbook: boolean
  photoCount: number
  onChanged?: (featuredInLookbook: boolean) => void
}) {
  const router = useRouter()
  const [featured, setFeatured] = useState(featuredInLookbook)
  const [sourceFeatured, setSourceFeatured] = useState(featuredInLookbook)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  if (featuredInLookbook !== sourceFeatured) {
    setSourceFeatured(featuredInLookbook)
    setFeatured(featuredInLookbook)
  }

  const disabled = lookbookToggleDisabled({ featuredInLookbook: featured, photoCount, pending })
  const showHint = lookbookToggleShowsPhotoHint({ featuredInLookbook: featured, photoCount })
  const label = lookbookToggleLabel(featured)

  function stopCardGestures(
    event: MouseEvent<HTMLElement> | PointerEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
  ) {
    event.stopPropagation()
  }

  function stopCardPointer(event: PointerEvent<HTMLElement>) {
    event.preventDefault()
    event.stopPropagation()
  }

  async function toggle(event: MouseEvent<HTMLButtonElement>) {
    stopCardGestures(event)
    if (disabled) return
    const next = !featured
    setPending(true)
    setError('')
    try {
      const response = await fetch(`/api/studio/sets/${setId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lookbookTogglePatch(next)),
      })
      const result = await readStudioResponse(response, LOOKBOOK_TOGGLE_ERROR)
      if (!result.ok) {
        setError(result.error)
        return
      }
      const saved = result.payload.set as { featuredInLookbook?: boolean } | undefined
      const confirmed = typeof saved?.featuredInLookbook === 'boolean' ? saved.featuredInLookbook : next
      setFeatured(confirmed)
      onChanged?.(confirmed)
      router.refresh()
    } catch {
      setError(studioNetworkErrorMessage(LOOKBOOK_TOGGLE_ERROR))
    } finally {
      setPending(false)
    }
  }

  return (
    <div
      className={styles.wrap}
      role="presentation"
      onClick={stopCardGestures}
      onKeyDown={stopCardGestures}
      onPointerDown={stopCardGestures}
    >
      <button
        className={`${styles.toggle}${featured ? ` ${styles.on}` : ''}${pending ? ` ${styles.pending}` : ''}`}
        type="button"
        aria-pressed={featured}
        aria-busy={pending}
        aria-label={featured ? 'Remove from Lookbook' : 'Add to Lookbook'}
        disabled={disabled}
        onClick={(event) => void toggle(event)}
        onPointerDown={stopCardPointer}
      >
        {featured ? <CheckIcon /> : null}
        <span>{pending ? 'Saving...' : label}</span>
      </button>
      {showHint ? <p className={styles.hint}>{LOOKBOOK_PHOTO_REQUIRED_HINT}</p> : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
