'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { detectBestNailStrip } from '@/lib/nail-strip-detect'
import { canvasToPngBlob, renderNailStrip } from '@/lib/nail-strip-render'
import { includedTiles, nextNudge, type NailTile } from '@/lib/nail-strip'
import styles from './StudioSetUx.module.css'

export type NailStripDraft = {
  blob: Blob | null
  include: boolean
}

type Source = File | string

export function NailStripEditor({
  sources,
  existingUrl,
  disabled = false,
  onDraftChange,
  onRemoveExisting,
}: {
  sources: Source[]
  existingUrl?: string | null
  disabled?: boolean
  onDraftChange: (draft: NailStripDraft) => void
  onRemoveExisting?: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bitmapRef = useRef<ImageBitmap | null>(null)
  const [tiles, setTiles] = useState<NailTile[]>([])
  const [include, setInclude] = useState(false)
  const [status, setStatus] = useState<'idle' | 'working' | 'ready' | 'missing'>('idle')
  const [generatedPreview, setGeneratedPreview] = useState('')
  const [removedExisting, setRemovedExisting] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const sourceKey = useMemo(
    () =>
      sources
        .map((source) => (typeof source === 'string' ? source : `${source.name}:${source.size}:${source.lastModified}`))
        .join('|'),
    [sources],
  )

  useEffect(() => {
    let cancelled = false
    async function run() {
      if (!sources.length) {
        setTiles([])
        setInclude(false)
        setGeneratedPreview('')
        setStatus(existingUrl && !removedExisting ? 'ready' : 'idle')
        onDraftChange({ blob: null, include: false })
        return
      }
      setStatus('working')
      try {
        const detected = await detectBestNailStrip(sources)
        if (cancelled) {
          detected?.bitmap.close()
          return
        }
        bitmapRef.current?.close()
        if (!detected) {
          bitmapRef.current = null
          setTiles([])
          setInclude(false)
          setGeneratedPreview('')
          setStatus('missing')
          onDraftChange({ blob: null, include: false })
          return
        }
        bitmapRef.current = detected.bitmap
        setTiles(detected.tiles)
        setInclude(detected.clean)
        setRemovedExisting(false)
        setConfirmRemove(false)
        setStatus('ready')
      } catch {
        if (cancelled) return
        bitmapRef.current?.close()
        bitmapRef.current = null
        setTiles([])
        setInclude(false)
        setGeneratedPreview('')
        setStatus('missing')
        onDraftChange({ blob: null, include: false })
      }
    }
    void run()
    return () => {
      cancelled = true
    }
    // The parent passes a fresh sources array each render; sourceKey captures identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceKey])

  useEffect(() => {
    const canvas = canvasRef.current
    const bitmap = bitmapRef.current
    if (!canvas || !bitmap || !tiles.length) {
      if (!tiles.length && (!existingUrl || removedExisting)) {
        onDraftChange({ blob: null, include: false })
      }
      return
    }
    const drawn = renderNailStrip(canvas, bitmap, tiles)
    if (!drawn) {
      setGeneratedPreview('')
      onDraftChange({ blob: null, include: false })
      return
    }
    setGeneratedPreview(canvas.toDataURL('image/png'))
    void canvasToPngBlob(canvas).then((blob) => {
      onDraftChange({ blob, include: Boolean(blob) && include && includedTiles(tiles).length > 0 })
    })
  }, [tiles, include, existingUrl, removedExisting, onDraftChange])

  useEffect(() => {
    return () => {
      bitmapRef.current?.close()
    }
  }, [])

  async function regenerate() {
    if (!sources.length) return
    setStatus('working')
    try {
      const detected = await detectBestNailStrip(sources)
      bitmapRef.current?.close()
      if (!detected) {
        bitmapRef.current = null
        setTiles([])
        setInclude(false)
        setGeneratedPreview('')
        setStatus('missing')
        onDraftChange({ blob: null, include: false })
        return
      }
      bitmapRef.current = detected.bitmap
      setTiles(detected.tiles)
      setInclude(detected.clean)
      setRemovedExisting(false)
      setConfirmRemove(false)
      setStatus('ready')
    } catch {
      setStatus('missing')
    }
  }

  function clearStrip() {
    setTiles([])
    setInclude(false)
    setGeneratedPreview('')
    setRemovedExisting(true)
    setConfirmRemove(false)
    onDraftChange({ blob: null, include: false })
    onRemoveExisting?.()
  }

  function updateTile(finger: NailTile['finger'], patch: Partial<NailTile>) {
    setTiles((current) => current.map((tile) => (tile.finger === finger ? { ...tile, ...patch } : tile)))
  }

  const previewUrl = generatedPreview || (!removedExisting ? existingUrl || '' : '')
  const showExisting = Boolean(existingUrl) && !removedExisting && !tiles.length && status !== 'working'
  const showPreview = Boolean(previewUrl) && (tiles.length > 0 || showExisting)

  return (
    <section className="nail-strip-editor stack">
      <div className="nail-strip-head">
        <div>
          <h3>Close-up Nail Strip</h3>
          <p className="meta">Each nail is cropped, rotated upright, and lined up for a clean close-up.</p>
        </div>
        {status === 'working' ? <p className="meta">Finding nails in this photo...</p> : null}
      </div>

      {status === 'missing' ? (
        <p className="notice" role="status" aria-live="polite">
          No hand detected automatically. You can still save the photo.
        </p>
      ) : null}

      {showPreview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="detail-strip-preview" src={previewUrl} alt="Close-up nail strip preview" />
      ) : null}

      <canvas ref={canvasRef} className="nail-strip-canvas" hidden />

      {tiles.length ? (
        <>
          <label>
            <input
              type="checkbox"
              checked={include}
              disabled={disabled}
              onChange={(event) => setInclude(event.target.checked)}
            />
            Include strip
          </label>
          <div className="nail-strip-tiles">
            {tiles.map((tile) => (
              <article className={`nail-strip-tile${tile.skipped ? ' is-skipped' : ''}`} key={tile.finger}>
                <div className="nail-strip-tile-head">
                  <p className="meta">{tile.label}</p>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={disabled}
                    onClick={() => updateTile(tile.finger, { skipped: !tile.skipped })}
                  >
                    {tile.skipped ? 'Restore' : 'Skip'}
                  </button>
                </div>
                <div className="nail-nudge" role="group" aria-label={`${tile.label} nudge`}>
                  <button className="btn btn-ghost" type="button" disabled={disabled || tile.skipped} onClick={() => updateTile(tile.finger, { nudge: nextNudge(tile.nudge, 'left', tile.cropSize) })}>
                    Left
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled || tile.skipped} onClick={() => updateTile(tile.finger, { nudge: nextNudge(tile.nudge, 'right', tile.cropSize) })}>
                    Right
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled || tile.skipped} onClick={() => updateTile(tile.finger, { nudge: nextNudge(tile.nudge, 'up', tile.cropSize) })}>
                    Up
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled || tile.skipped} onClick={() => updateTile(tile.finger, { nudge: nextNudge(tile.nudge, 'down', tile.cropSize) })}>
                    Down
                  </button>
                </div>
                <div className="nail-nudge-zoom" role="group" aria-label={`${tile.label} zoom`}>
                  <button className="btn btn-ghost" type="button" disabled={disabled || tile.skipped} onClick={() => updateTile(tile.finger, { nudge: nextNudge(tile.nudge, 'in', tile.cropSize) })}>
                    Zoom in
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={disabled || tile.skipped} onClick={() => updateTile(tile.finger, { nudge: nextNudge(tile.nudge, 'out', tile.cropSize) })}>
                    Zoom out
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      ) : null}

      <div className="chip-row">
        <button className="btn btn-ghost" type="button" disabled={disabled || !sources.length || status === 'working'} onClick={() => void regenerate()}>
          Regenerate
        </button>
        {confirmRemove ? (
          <>
            <button className={`btn ${styles.danger}`} type="button" disabled={disabled} onClick={clearStrip}>
              Confirm remove
            </button>
            <button className="btn btn-ghost" type="button" disabled={disabled} onClick={() => setConfirmRemove(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button
            className="btn btn-ghost"
            type="button"
            disabled={disabled || (!tiles.length && !existingUrl)}
            onClick={() => setConfirmRemove(true)}
          >
            Remove
          </button>
        )}
      </div>
    </section>
  )
}
