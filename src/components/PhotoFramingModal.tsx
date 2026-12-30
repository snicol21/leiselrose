'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { SetMedia } from './SetMedia'
import { useDialogFocus } from './useDialogFocus'
import { useOverlayScrollLock } from './useOverlayScrollLock'
import { prefersReducedMotion, surfaceExitDelayMs } from '@/lib/surface-transition'
import styles from './SetPhotoGrid.module.css'
import {
  DEFAULT_FOCAL_X,
  DEFAULT_FOCAL_Y,
  DEFAULT_FOCAL_ZOOM,
  MAX_FOCAL_ZOOM,
  MIN_FOCAL_ZOOM,
  clampFocalZoom,
  focalFromPointerDrag,
  imagePointAtFrame,
  normalizePhotoFraming,
  type CoverFrameMetrics,
  type PhotoFraming,
  type PhotoFramingLike,
} from '@/lib/photo-framing'
import type { MediaLike } from '@/lib/media'

type FramingMedia = MediaLike &
  PhotoFramingLike & {
    alt?: string | null
  }

type DragState = {
  pointerId: number
  grabU: number
  grabV: number
  startFocalX: number
  startFocalY: number
  metrics: CoverFrameMetrics
}

function readFrameMetrics(frame: HTMLDivElement): CoverFrameMetrics {
  const rect = frame.getBoundingClientRect()
  const media = frame.querySelector('img, video')
  let imageWidth = rect.width
  let imageHeight = rect.height
  if (media instanceof HTMLImageElement && media.naturalWidth && media.naturalHeight) {
    imageWidth = media.naturalWidth
    imageHeight = media.naturalHeight
  } else if (media instanceof HTMLVideoElement && media.videoWidth && media.videoHeight) {
    imageWidth = media.videoWidth
    imageHeight = media.videoHeight
  }
  return {
    frameWidth: rect.width,
    frameHeight: rect.height,
    imageWidth,
    imageHeight,
  }
}

function pointerDistance(a: { x: number; y: number }, b: { x: number; y: number }) {
  return Math.hypot(a.x - b.x, a.y - b.y)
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
  const framingRef = useRef<PhotoFraming>(normalizePhotoFraming(media))
  const dragRef = useRef<DragState | null>(null)
  const pointersRef = useRef(new Map<number, { x: number; y: number }>())
  const pinchRef = useRef<{ startDistance: number; startZoom: number } | null>(null)
  const [framing, setFraming] = useState<PhotoFraming>(() => normalizePhotoFraming(media))
  const [saving, setSaving] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [closing, setClosing] = useState(false)

  const requestClose = useCallback(() => {
    if (closing) return
    const delay = surfaceExitDelayMs(prefersReducedMotion())
    if (delay === 0) {
      onClose()
      return
    }
    setClosing(true)
    window.setTimeout(onClose, delay)
  }, [closing, onClose])

  useDialogFocus(!closing, closeRef, dialogRef)
  useOverlayScrollLock(true)

  useEffect(() => {
    framingRef.current = framing
  }, [framing])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose()
    }
    document.addEventListener('keydown', onKey)
    const previousTouchAction = document.body.style.touchAction
    document.body.style.touchAction = 'none'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.touchAction = previousTouchAction
    }
  }, [requestClose])

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const preventScroll = (event: TouchEvent) => {
      if (event.touches.length > 1) return
      event.preventDefault()
    }
    frame.addEventListener('touchmove', preventScroll, { passive: false })
    return () => frame.removeEventListener('touchmove', preventScroll)
  }, [])

  function commitFraming(next: PhotoFraming) {
    framingRef.current = next
    setFraming(next)
  }

  function beginPinch() {
    const points = [...pointersRef.current.values()]
    const first = points[0]
    const second = points[1]
    if (!first || !second) return
    dragRef.current = null
    pinchRef.current = {
      startDistance: Math.max(1, pointerDistance(first, second)),
      startZoom: framingRef.current.focalZoom,
    }
    setDragging(true)
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (pending || saving) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    if (pointersRef.current.size >= 2) {
      beginPinch()
      return
    }
    const frame = frameRef.current
    if (!frame) return
    const rect = frame.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const metrics = readFrameMetrics(frame)
    const current = framingRef.current
    const grab = imagePointAtFrame(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      current,
      metrics,
    )
    dragRef.current = {
      pointerId: event.pointerId,
      grabU: grab.x,
      grabV: grab.y,
      startFocalX: current.focalX,
      startFocalY: current.focalY,
      metrics,
    }
    setDragging(true)
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointersRef.current.has(event.pointerId)) return
    event.preventDefault()
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const pinch = pinchRef.current
    if (pinch && pointersRef.current.size >= 2) {
      const points = [...pointersRef.current.values()]
      const first = points[0]
      const second = points[1]
      if (!first || !second) return
      const nextZoom = clampFocalZoom(pinch.startZoom * (pointerDistance(first, second) / pinch.startDistance))
      commitFraming({ ...framingRef.current, focalZoom: nextZoom })
      return
    }
    const drag = dragRef.current
    const frame = frameRef.current
    if (!drag || drag.pointerId !== event.pointerId || !frame) return
    const rect = frame.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const next = focalFromPointerDrag({
      startFocalX: drag.startFocalX,
      startFocalY: drag.startFocalY,
      zoom: framingRef.current.focalZoom,
      grabU: drag.grabU,
      grabV: drag.grabV,
      pointerX: event.clientX - rect.left,
      pointerY: event.clientY - rect.top,
      metrics: {
        ...drag.metrics,
        frameWidth: rect.width,
        frameHeight: rect.height,
      },
    })
    commitFraming({
      ...framingRef.current,
      focalX: next.focalX,
      focalY: next.focalY,
    })
  }

  function endPointer(event: React.PointerEvent<HTMLDivElement>) {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size < 2) pinchRef.current = null
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null
    if (!dragRef.current && !pinchRef.current) setDragging(false)
  }

  async function save() {
    setSaving(true)
    const ok = await onSave(framing)
    setSaving(false)
    if (ok) requestClose()
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      className={`${styles.modalBackdrop}${closing ? ` ${styles.modalBackdropLeaving}` : ''}`}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') requestClose()
      }}
    >
      <div
        ref={dialogRef}
        className={`${styles.modal}${closing ? ` ${styles.modalLeaving}` : ''}`}
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-labelledby="reposition-photo-title"
      >
        <div className={styles.modalHead}>
          <div>
            <h2 id="reposition-photo-title">Reposition photo</h2>
            <p className="meta">Drag the photo to center the nails in the Lookbook frame.</p>
          </div>
          <button ref={closeRef} className="btn btn-ghost" type="button" onClick={requestClose}>
            Close
          </button>
        </div>
        <div
          ref={frameRef}
          className={`${styles.previewFrame}${dragging ? ` ${styles.previewDragging}` : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endPointer}
          onPointerCancel={endPointer}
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
              commitFraming({
                ...framingRef.current,
                focalZoom: Number(event.target.value),
              })
            }
          />
        </label>
        <div className={styles.modalFoot}>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={pending || saving}
            onClick={() =>
              commitFraming({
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
