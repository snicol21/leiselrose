'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { nailSliceStyle, nailStripSlices, type NailStripSlice } from '@/lib/nail-strip-slice'
import {
  dismissVisuals,
  isViewerDismissSwipe,
  pointInRect,
  shouldDismissViewer,
  VIEWER_GESTURE_LOCK_PX,
} from '@/lib/viewer-dismiss'
import { ViewerCloseButton } from './ViewerCloseButton'
import { ViewerIcon } from './ViewerIcons'
import { useDialogFocus } from './useDialogFocus'

export function NailSlice({
  src,
  slice,
  alt,
}: {
  src: string
  slice: NailStripSlice
  alt: string
}) {
  return (
    <span className="nail-slice">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} draggable={false} decoding="async" loading="eager" style={nailSliceStyle(slice)} />
    </span>
  )
}

export function NailStripViewer({
  src,
  alt,
  slices,
  index,
  onClose,
  onIndexChange,
}: {
  src: string
  alt: string
  slices: NailStripSlice[]
  index: number
  onClose: () => void
  onIndexChange: (index: number) => void
}) {
  const viewerRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const swipeDelta = useRef({ dx: 0, dy: 0 })
  const swipeFromThumbs = useRef(false)
  const gestureLock = useRef<'dismiss' | 'other' | null>(null)
  const lastMove = useRef<{ y: number; t: number } | null>(null)
  const velocityY = useRef(0)

  function reducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  function applyDismissVisuals(dy: number, settling: boolean) {
    const viewer = viewerRef.current
    const frame = frameRef.current
    const visuals = reducedMotion()
      ? { offsetY: 0, scale: 1, backdropOpacity: 1 }
      : dismissVisuals(dy, window.innerHeight)
    if (viewer) {
      viewer.style.setProperty('--viewer-backdrop', String(visuals.backdropOpacity))
      viewer.classList.toggle('is-dismissing', !settling && visuals.offsetY > 0)
      viewer.classList.toggle('is-dismiss-settling', settling)
    }
    if (frame) {
      frame.style.transform = `translateY(${visuals.offsetY}px) scale(${visuals.scale})`
    }
  }

  function finishSwipe(clientX: number, clientY: number, target: EventTarget | null, preferDelta = false) {
    const start = swipeStart.current
    const fromThumbs = swipeFromThumbs.current
    const lockedDismiss = gestureLock.current === 'dismiss'
    swipeStart.current = null
    swipeFromThumbs.current = false
    gestureLock.current = null
    const moved = swipeDelta.current.dx !== 0 || swipeDelta.current.dy !== 0
    const dx = preferDelta || moved ? swipeDelta.current.dx : start ? clientX - start.x : 0
    const dy = preferDelta || moved ? swipeDelta.current.dy : start ? clientY - start.y : 0
    swipeDelta.current = { dx: 0, dy: 0 }
    if (!start && dx === 0 && dy === 0) return
    if (
      !fromThumbs &&
      lockedDismiss &&
      (shouldDismissViewer(dy, velocityY.current, dx) || (reducedMotion() && isViewerDismissSwipe(dx, dy)))
    ) {
      onClose()
      return
    }
    if (lockedDismiss) {
      applyDismissVisuals(0, !reducedMotion())
      return
    }
    if (!fromThumbs && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) onIndexChange(Math.min(slices.length - 1, index + 1))
      else onIndexChange(Math.max(0, index - 1))
      return
    }
    if (Math.abs(dx) >= 8 || Math.abs(dy) >= 8) return
    const frame = frameRef.current?.getBoundingClientRect()
    if (frame && !pointInRect(clientX, clientY, frame)) {
      if (target instanceof Element && target.closest('button, a')) return
      onClose()
    }
  }
  const slice = slices[index] || slices[0]

  useEffect(() => {
    if (!src) return
    const image = new Image()
    image.decoding = 'async'
    image.src = src
  }, [src])

  useEffect(() => {
    const viewer = viewerRef.current
    const frame = frameRef.current
    if (viewer) {
      viewer.style.setProperty('--viewer-backdrop', '1')
      viewer.classList.remove('is-dismissing', 'is-dismiss-settling')
    }
    if (frame) frame.style.transform = ''
  }, [index])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  useDialogFocus(true, closeRef, viewerRef)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
      if (event.key === 'ArrowRight') onIndexChange(Math.min(slices.length - 1, index + 1))
      if (event.key === 'ArrowLeft') onIndexChange(Math.max(0, index - 1))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, onClose, onIndexChange, slices.length])

  if (typeof document === 'undefined' || !slice) return null

  return createPortal(
    <div
      ref={viewerRef}
      className="nail-zoom"
      role="dialog"
      aria-modal="true"
      aria-label={`${alt} nail zoom`}
      onPointerDown={(event) => {
        swipeStart.current = { x: event.clientX, y: event.clientY }
        swipeDelta.current = { dx: 0, dy: 0 }
        gestureLock.current = null
        lastMove.current = { y: event.clientY, t: performance.now() }
        velocityY.current = 0
        swipeFromThumbs.current =
          event.target instanceof Element && Boolean(event.target.closest('.nail-zoom-thumbs'))
      }}
      onPointerMove={(event) => {
        const start = swipeStart.current
        if (!start) return
        const dx = event.clientX - start.x
        const dy = event.clientY - start.y
        swipeDelta.current = { dx, dy }
        if (swipeFromThumbs.current) return
        if (
          !gestureLock.current &&
          (Math.abs(dx) > VIEWER_GESTURE_LOCK_PX || Math.abs(dy) > VIEWER_GESTURE_LOCK_PX)
        ) {
          gestureLock.current = dy > VIEWER_GESTURE_LOCK_PX && dy > Math.abs(dx) ? 'dismiss' : 'other'
        }
        if (gestureLock.current === 'dismiss') {
          const now = performance.now()
          if (lastMove.current) {
            const dt = now - lastMove.current.t
            if (dt > 0) velocityY.current = (event.clientY - lastMove.current.y) / dt
          }
          lastMove.current = { y: event.clientY, t: now }
          applyDismissVisuals(dy, false)
        }
      }}
      onPointerUp={(event) => {
        finishSwipe(event.clientX, event.clientY, event.target)
      }}
      onPointerCancel={(event) => {
        finishSwipe(event.clientX, event.clientY, event.target, true)
      }}
    >
      <div className="nail-zoom-toolbar">
        <p className="nail-zoom-count">
          Nail {index + 1} of {slices.length}
        </p>
        <ViewerCloseButton buttonRef={closeRef} label="Close nail zoom" onClick={onClose} />
      </div>

      <div className="nail-zoom-stage">
        <button
          className="photo-viewer-nav photo-viewer-prev"
          type="button"
          aria-label="Previous nail"
          disabled={index === 0}
          onClick={() => onIndexChange(Math.max(0, index - 1))}
        >
          <ViewerIcon name="prev" />
        </button>
        <div className="nail-zoom-track">
          {slices.map((item) => {
            const active = item.index === index
            return (
              <div
                key={item.index}
                className={`nail-zoom-slide${active ? ' is-active' : ''}`}
                aria-hidden={!active}
              >
                <div className="nail-zoom-frame" ref={active ? frameRef : undefined}>
                  <NailSlice src={src} slice={item} alt={active ? `${alt}, nail ${item.index + 1}` : ''} />
                </div>
              </div>
            )
          })}
        </div>
        <button
          className="photo-viewer-nav photo-viewer-next"
          type="button"
          aria-label="Next nail"
          disabled={index === slices.length - 1}
          onClick={() => onIndexChange(Math.min(slices.length - 1, index + 1))}
        >
          <ViewerIcon name="next" />
        </button>
      </div>

      <p className="nail-zoom-hint">Swipe or tap the arrows to change nails. Swipe down or tap Close to exit.</p>

      <div className="nail-zoom-thumbs" role="tablist" aria-label="Nail thumbnails">
        {slices.map((item) => (
          <button
            key={item.index}
            className={`nail-zoom-thumb${item.index === index ? ' is-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={item.index === index}
            aria-label={`Show nail ${item.index + 1}`}
            onClick={() => onIndexChange(item.index)}
          >
            <NailSlice src={src} slice={item} alt="" />
          </button>
        ))}
      </div>
    </div>,
    document.body,
  )
}

export function useNailStripSlices(src: string | undefined, stored?: NailStripSlice[] | null) {
  const hasStored = Boolean(stored && stored.length)
  const [inferred, setInferred] = useState(() => nailStripSlices(0, 0))

  useEffect(() => {
    if (hasStored || !src) return
    const image = new Image()
    image.onload = () => {
      setInferred(nailStripSlices(image.naturalWidth, image.naturalHeight))
    }
    image.src = src
  }, [src, hasStored])

  return hasStored && stored ? stored : inferred
}
