'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SetMedia } from './SetMedia'
import { useDialogFocus } from './useDialogFocus'
import styles from './SetPhotoGrid.module.css'
import {
  DEFAULT_FOCAL_X,
  DEFAULT_FOCAL_Y,
  DEFAULT_FOCAL_ZOOM,
  MAX_FOCAL_ZOOM,
  MIN_FOCAL_ZOOM,
  clampFocal,
  normalizePhotoFraming,
  type PhotoFraming,
  type PhotoFramingLike,
} from '@/lib/photo-framing'
import type { MediaLike } from '@/lib/media'

type FramingMedia = MediaLike &
  PhotoFramingLike & {
    alt?: string | null
  }

export function PhotoFramingModal({
  media,
  pending = false,
  onClose,
  onSave,
}: {
  media: FramingMedia
  pending?: boolean
  onClose: () => void
  onSave: (framing: PhotoFraming) => Promise<boolean> | boolean
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    startFocalX: number
    startFocalY: number
  } | null>(null)
  const [framing, setFraming] = useState<PhotoFraming>(() => normalizePhotoFraming(media))
  const [saving, setSaving] = useState(false)

  useDialogFocus(true, closeRef, dialogRef)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  function updateFocal(nextX: number, nextY: number) {
    setFraming((current) => ({
      ...current,
      focalX: clampFocal(nextX),
      focalY: clampFocal(nextY),
    }))
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (pending || saving) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startFocalX: framing.focalX,
      startFocalY: framing.focalY,
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const frame = frameRef.current
    if (!drag || drag.pointerId !== event.pointerId || !frame) return
    const rect = frame.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nextX = drag.startFocalX - ((event.clientX - drag.startX) / rect.width) * 100
    const nextY = drag.startFocalY - ((event.clientY - drag.startY) / rect.height) * 100
    updateFocal(nextX, nextY)
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null
  }

  async function save() {
    setSaving(true)
    const ok = await onSave(framing)
    setSaving(false)
    if (ok) onClose()
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div
        ref={dialogRef}
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reposition-photo-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.modalHead}>
          <div>
            <h2 id="reposition-photo-title">Reposition photo</h2>
            <p className="meta">Drag the photo to center the nails in the Lookbook frame.</p>
          </div>
          <button ref={closeRef} className="btn btn-ghost" type="button" onClick={onClose}>
            Close
          </button>
        </div>
        <div
          ref={frameRef}
          className={styles.previewFrame}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <SetMedia
            media={{ ...media, ...framing }}
            className={styles.previewImage}
            alt={media.alt || 'Nail photo'}
          />
        </div>
        <label className={styles.zoomField} htmlFor="photo-framing-zoom">
          <span>Zoom {framing.focalZoom.toFixed(1)}x</span>
          <input
            id="photo-framing-zoom"
            type="range"
            min={MIN_FOCAL_ZOOM}
            max={MAX_FOCAL_ZOOM}
            step={0.1}
            value={framing.focalZoom}
            disabled={pending || saving}
            onChange={(event) =>
              setFraming((current) => ({
                ...current,
                focalZoom: Number(event.target.value),
              }))
            }
          />
        </label>
        <div className={styles.modalFoot}>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={pending || saving}
            onClick={() =>
              setFraming({
                focalX: DEFAULT_FOCAL_X,
                focalY: DEFAULT_FOCAL_Y,
                focalZoom: DEFAULT_FOCAL_ZOOM,
              })
            }
          >
            Reset
          </button>
          <button className="btn btn-primary" type="button" disabled={pending || saving} onClick={() => void save()}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
