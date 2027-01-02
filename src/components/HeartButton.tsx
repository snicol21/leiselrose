'use client'

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { SET_FAVORITE_EVENT } from '@/lib/motion'
import { publicHeartCountLabel } from '@/lib/set-reaction-sort'
import { FavoriteRoseBloom } from './FavoriteRoseBloom'

type HeartButtonProps = {
  setId: string | number
  title: string
  hearted?: boolean
  count?: number
  showZeroCount?: boolean
  className?: string
  onChange?: (next: { hearted: boolean; count: number }) => void
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg className="heart-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        d="M12 20.4 10.6 19C6.4 15.2 3.6 12.7 3.6 9.5 3.6 7 5.5 5.1 8 5.1c1.4 0 2.8.7 3.6 1.7C12.4 5.8 13.8 5.1 15.2 5.1c2.5 0 4.4 1.9 4.4 4.4 0 3.2-2.8 5.7-7 9.5L12 20.4Z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function HeartButton({
  setId,
  title,
  hearted = false,
  count = 0,
  showZeroCount = false,
  className = '',
  onChange,
}: HeartButtonProps) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [liked, setLiked] = useState(hearted)
  const [heartCount, setHeartCount] = useState(count)
  const [busy, setBusy] = useState(false)
  const [pop, setPop] = useState(false)
  const [roll, setRoll] = useState(false)
  const [bloomId, setBloomId] = useState(0)
  const likedRef = useRef(liked)
  const countRef = useRef(heartCount)
  const busyRef = useRef(busy)
  const saveReactionRef = useRef<(nextLiked: boolean) => Promise<void>>(async () => undefined)
  const countLabel = showZeroCount ? String(heartCount) : publicHeartCountLabel(heartCount)
  const actionLabel = liked ? `Remove heart from ${title}` : `Heart ${title}`
  const accessibleName = countLabel ? `${actionLabel}, ${countLabel}` : actionLabel

  function stopCardNavigation(event: MouseEvent<HTMLButtonElement> | PointerEvent<HTMLButtonElement>) {
    event.preventDefault()
    event.stopPropagation()
  }

  async function saveReaction(nextLiked: boolean) {
    if (busyRef.current) return

    const previous = { hearted: likedRef.current, count: countRef.current }
    const nextCount = Math.max(0, previous.count + (nextLiked === previous.hearted ? 0 : nextLiked ? 1 : -1))
    setLiked(nextLiked)
    setHeartCount(nextCount)
    setPop(true)
    if (nextLiked) setBloomId((current) => current + 1)
    if (!nextLiked) setBloomId(0)
    if (nextCount !== previous.count) setRoll(true)
    setBusy(true)
    onChange?.({ hearted: nextLiked, count: nextCount })

    try {
      const response = await fetch(`/api/sets/${setId}/reaction`, {
        method: 'POST',
        credentials: 'include',
      })
      const body = (await response.json().catch(() => ({}))) as {
        hearted?: boolean
        count?: number
        error?: string
      }
      if (!response.ok || typeof body.hearted !== 'boolean' || typeof body.count !== 'number') {
        throw new Error(body.error || 'Could not save this heart.')
      }
      setLiked(body.hearted)
      setHeartCount(body.count)
      onChange?.({ hearted: body.hearted, count: body.count })
    } catch {
      setLiked(previous.hearted)
      setHeartCount(previous.count)
      onChange?.(previous)
      if (!previous.hearted) setBloomId(0)
    } finally {
      setBusy(false)
      window.setTimeout(() => setPop(false), 280)
      window.setTimeout(() => setRoll(false), 280)
    }
  }

  async function toggle(event: MouseEvent<HTMLButtonElement>) {
    stopCardNavigation(event)
    await saveReaction(!likedRef.current)
  }

  useEffect(() => {
    likedRef.current = liked
    countRef.current = heartCount
    busyRef.current = busy
    saveReactionRef.current = saveReaction
  })

  useEffect(() => {
    const button = buttonRef.current
    const root = button?.closest('article, .share-set')
    if (!root) return
    const onFavorite = (event: Event) => {
      const detail = (event as CustomEvent<{ setId?: string }>).detail
      if (String(detail?.setId) !== String(setId)) return
      if (likedRef.current) {
        setPop(true)
        window.setTimeout(() => setPop(false), 280)
        return
      }
      void saveReactionRef.current(true)
    }
    root.addEventListener(SET_FAVORITE_EVENT, onFavorite)
    return () => root.removeEventListener(SET_FAVORITE_EVENT, onFavorite)
  }, [setId])

  return (
    <button
      ref={buttonRef}
      className={`heart-toggle${liked ? ' is-hearted' : ''}${pop ? ' is-pop' : ''}${countLabel ? ' has-count' : ''}${className ? ` ${className}` : ''}`}
      type="button"
      aria-pressed={liked}
      aria-label={accessibleName}
      disabled={busy}
      onClick={(event) => void toggle(event)}
      onPointerDown={stopCardNavigation}
    >
      <FavoriteRoseBloom playId={bloomId} />
      <HeartIcon filled={liked} />
      {countLabel ? (
        <span className="heart-count-clip">
          <span className={`heart-count${roll ? ' is-roll' : ''}`}>{countLabel}</span>
        </span>
      ) : null}
    </button>
  )
}
