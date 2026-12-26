'use client'

import { useEffect, useMemo, useState } from 'react'
import { NailStripTileEditor } from './NailStripTileEditor'
import { isVideoMedia } from '@/lib/media'
import type { NailStripSlice } from '@/lib/nail-strip-slice'
import {
  DETAIL_STRIP_STALE_MS,
  isDetailStripGeneratingStale,
  parseDetailStripTiles,
  type DetailStripTile,
} from '@/lib/nail-strip-tiles'
import type { DetailStripStatus, StudioPhoto } from '@/lib/studio-sets'
import styles from './StudioSetUx.module.css'

function statusLabel(status: DetailStripStatus, hasStrip: boolean, stale: boolean): string {
  if (stale) return 'Previous run timed out'
  if (status === 'generating') return 'Generating close-up strip...'
  if (status === 'failed') return 'Could not detect clear nails'
  if (status === 'ready' || hasStrip) return 'Ready'
  return 'No close-up strip yet'
}

export function NailStripEditor({
  setId,
  photos,
  existingUrl,
  status,
  manual = false,
  slices = null,
  tiles = null,
  startedAt = null,
  updatedAt = null,
  disabled = false,
  onSetChange,
}: {
  setId: number
  photos: StudioPhoto[]
  existingUrl?: string | null
  status: DetailStripStatus
  manual?: boolean
  slices?: NailStripSlice[] | null
  tiles?: DetailStripTile[] | null
  startedAt?: string | null
  updatedAt?: string | null
  disabled?: boolean
  onSetChange?: (next: {
    detailStripUrl: string | null
    status: DetailStripStatus
    manual: boolean
    slices: NailStripSlice[] | null
    tiles: DetailStripTile[] | null
    startedAt: string | null
    updatedAt: string | null
  }) => void
}) {
  const stillPhotos = useMemo(() => photos.filter((photo) => !isVideoMedia(photo)), [photos])
  const [photoId, setPhotoId] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [editedTiles, setEditedTiles] = useState<DetailStripTile[] | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const stripUrl = existingUrl || ''
  const stale = isDetailStripGeneratingStale(status, startedAt, updatedAt, now)
  const draftTiles = editedTiles ?? tiles

  useEffect(() => {
    if (status !== 'generating') return
    const timer = window.setInterval(() => setNow(Date.now()), 15000)
    return () => window.clearInterval(timer)
  }, [status])

  useEffect(() => {
    if (status !== 'generating') return
    let cancelled = false
    const started = Date.now()

    async function poll() {
      while (!cancelled && Date.now() - started < DETAIL_STRIP_STALE_MS) {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        if (cancelled) return
        const response = await fetch(`/api/studio/sets/${setId}`, { credentials: 'include' })
        const data = await response.json().catch(() => ({}))
        if (!response.ok || cancelled) continue
        const nextStatus = (data.set?.detailStripStatus || 'idle') as DetailStripStatus
        const nextUrl = data.set?.detailStrip?.url || ''
        onSetChange?.({
          detailStripUrl: nextUrl || null,
          status: nextStatus,
          manual: Boolean(data.set?.detailStripManual),
          slices: data.set?.detailStripSlices || null,
          tiles: parseDetailStripTiles(data.set?.detailStripTiles),
          startedAt: data.set?.detailStripStartedAt || null,
          updatedAt: data.set?.updatedAt || null,
        })
        if (nextStatus !== 'generating') {
          setEditedTiles(null)
          return
        }
      }
    }

    void poll()
    return () => {
      cancelled = true
    }
  }, [setId, status, onSetChange])

  function emitFromSet(data: {
    set?: {
      detailStrip?: { url?: string | null } | null
      detailStripStatus?: DetailStripStatus
      detailStripManual?: boolean
      detailStripSlices?: NailStripSlice[] | null
      detailStripTiles?: unknown
      detailStripStartedAt?: string | null
      updatedAt?: string | null
    } | null
    slices?: NailStripSlice[] | null
    tiles?: DetailStripTile[] | null
  }, fallbackStatus: DetailStripStatus) {
    onSetChange?.({
      detailStripUrl: data.set?.detailStrip?.url || stripUrl || null,
      status: (data.set?.detailStripStatus || fallbackStatus) as DetailStripStatus,
      manual: Boolean(data.set?.detailStripManual),
      slices: data.set?.detailStripSlices || data.slices || slices,
      tiles: parseDetailStripTiles(data.set?.detailStripTiles) || data.tiles || editedTiles || tiles,
      startedAt: data.set?.detailStripStartedAt || null,
      updatedAt: data.set?.updatedAt || null,
    })
  }

  async function regenerate() {
    setPending(true)
    setError('')
    onSetChange?.({
      detailStripUrl: stripUrl || null,
      status: 'generating',
      manual,
      slices,
      tiles: draftTiles,
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    const response = await fetch(`/api/studio/sets/${setId}/detail-strip`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        force: true,
        ...(photoId ? { photoId } : {}),
      }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      emitFromSet(data, 'failed')
      setError(data.error || 'Could not detect clear nails.')
      return
    }
    setEditedTiles(null)
    emitFromSet(data, (data.set?.detailStripStatus || 'ready') as DetailStripStatus)
  }

  async function saveTiles(nextTiles: DetailStripTile[]) {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${setId}/detail-strip`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tiles: nextTiles }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      emitFromSet(data, data.set?.detailStripStatus || status)
      setError(data.error || 'Could not save the edited nail strip.')
      return false
    }
    setEditedTiles(null)
    emitFromSet(data, 'ready')
    return true
  }

  async function uploadManual(file: File | null) {
    if (!file) return
    setPending(true)
    setError('')
    const form = new FormData()
    form.set('detailStrip', file, file.name || 'nail-strip.png')
    const response = await fetch(`/api/studio/sets/${setId}/strip`, {
      method: 'POST',
      credentials: 'include',
      body: form,
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not save the close-up strip.')
      return
    }
    onSetChange?.({
      detailStripUrl: data.set?.detailStrip?.url || null,
      status: 'ready',
      manual: true,
      slices: data.set?.detailStripSlices || null,
      tiles: parseDetailStripTiles(data.set?.detailStripTiles),
      startedAt: data.set?.detailStripStartedAt || null,
      updatedAt: data.set?.updatedAt || null,
    })
  }

  async function clearStrip() {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${setId}/strip`, {
      method: 'DELETE',
      credentials: 'include',
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    setConfirmRemove(false)
    if (!response.ok) {
      setError(data.error || 'Could not remove the close-up strip.')
      return
    }
    onSetChange?.({
      detailStripUrl: null,
      status: 'idle',
      manual: false,
      slices: null,
      tiles: null,
      startedAt: null,
      updatedAt: data.set?.updatedAt || null,
    })
  }

  const busy = disabled || pending || (status === 'generating' && !stale)

  return (
    <section className="nail-strip-editor stack">
      <div className="nail-strip-head">
        <div>
          <h3>Close-up Nail Strip</h3>
          <p className="meta">
            Clear nail plates are cropped, rotated upright, and lined up automatically, even if the hand is angled or
            curled.
          </p>
        </div>
        <p className="meta" role="status" aria-live="polite">
          {statusLabel(status, Boolean(stripUrl), stale)}
        </p>
      </div>

      {manual ? <p className="meta">This strip was uploaded by hand. Regenerating will replace it.</p> : null}

      {stale ? (
        <p className="notice" role="status" aria-live="polite">
          Previous run timed out. Tap to retry.
        </p>
      ) : null}

      {status === 'failed' && !error ? (
        <p className="notice" role="status" aria-live="polite">
          Could not detect clear nails. Try Regenerate strip, pick a sharper photo, or upload a strip.
        </p>
      ) : null}

      {stripUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="detail-strip-preview" src={stripUrl} alt="Close-up nail strip preview" />
      ) : null}

      {stillPhotos.length ? (
        <NailStripTileEditor
          photos={stillPhotos}
          tiles={draftTiles}
          disabled={busy}
          onTilesChange={setEditedTiles}
          onSave={saveTiles}
        />
      ) : null}

      {stillPhotos.length > 1 ? (
        <div className="field">
          <label htmlFor="strip-photo">Pick photo</label>
          <select
            id="strip-photo"
            value={photoId}
            disabled={busy}
            onChange={(event) => setPhotoId(event.target.value)}
          >
            <option value="">All photos (auto)</option>
            {stillPhotos.map((photo, index) => (
              <option key={photo.id} value={String(photo.id)}>
                Photo {index + 1}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="chip-row">
        <button className="btn btn-primary" type="button" disabled={busy || !stillPhotos.length} onClick={() => void regenerate()}>
          Regenerate strip
        </button>
        <label className="btn btn-ghost">
          Upload strip
          <input
            type="file"
            accept="image/*"
            hidden
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0] || null
              event.currentTarget.value = ''
              void uploadManual(file)
            }}
          />
        </label>
        {confirmRemove ? (
          <>
            <button className={`btn ${styles.danger}`} type="button" disabled={busy} onClick={() => void clearStrip()}>
              Confirm remove
            </button>
            <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => setConfirmRemove(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button
            className="btn btn-ghost"
            type="button"
            disabled={busy || !stripUrl}
            onClick={() => setConfirmRemove(true)}
          >
            Remove
          </button>
        )}
      </div>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {slices?.length ? <p className="meta">{slices.length} nail close-ups in this strip.</p> : null}
    </section>
  )
}
