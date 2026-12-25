'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NailStripViewer, useNailStripSlices } from './NailStripViewer'
import { ShareButton } from './ShareButton'
import { ViewerCloseButton } from './ViewerCloseButton'
import { ViewerIcon } from './ViewerIcons'
import {
  DOUBLE_TAP_MS,
  MIN_ZOOM,
  clampZoom,
  nextDoubleTapZoom,
  pinchDistance,
  zoomAroundPoint,
} from '@/lib/photo-zoom'
import { containedImageRect, isViewerDismissSwipe, pointInRect } from '@/lib/viewer-dismiss'

export type ViewerPhoto = { url: string; alt: string }

export function PhotoViewer({
  photos,
  index,
  onClose,
  onIndexChange,
  share,
  detailStrip,
}: {
  photos: ViewerPhoto[]
  index: number
  onClose: () => void
  onIndexChange: (index: number) => void
  share?: { title: string; path: string; text?: string; photoUrl?: string | null; stripUrl?: string | null }
  detailStrip?: ViewerPhoto | null
}) {
  const stageRef = useRef<HTMLDivElement>(null)
  const imgRef = useRef<HTMLImageElement>(null)
  const stageRect = useRef<DOMRect | null>(null)
  const interacting = useRef(false)
  const [scale, setScale] = useState(MIN_ZOOM)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [closing, setClosing] = useState(false)
  const scaleRef = useRef(MIN_ZOOM)
  const panRef = useRef({ x: 0, y: 0 })
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchStart = useRef<{ distance: number; scale: number } | null>(null)
  const dragStart = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const swipeDelta = useRef({ dx: 0, dy: 0 })
  const lastTap = useRef(0)
  const [nailIndex, setNailIndex] = useState<number | null>(null)
  const nailSlices = useNailStripSlices(detailStrip?.url)

  const photo = photos[index]

  useEffect(() => {
    scaleRef.current = scale
    panRef.current = pan
  }, [scale, pan])

  useEffect(() => {
    const urls = photos.map((item) => item.url)
    if (detailStrip?.url) urls.push(detailStrip.url)
    for (const url of urls) {
      const image = new Image()
      image.decoding = 'async'
      image.src = url
    }
  }, [detailStrip?.url, photos])

  const changePhoto = useCallback((nextIndex: number) => {
    scaleRef.current = MIN_ZOOM
    panRef.current = { x: 0, y: 0 }
    interacting.current = false
    pointers.current.clear()
    pinchStart.current = null
    dragStart.current = null
    swipeStart.current = null
    setScale(MIN_ZOOM)
    setPan({ x: 0, y: 0 })
    onIndexChange(nextIndex)
  }, [onIndexChange])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  const applyTransform = useCallback((nextScale: number, nextPan: { x: number; y: number }, animate: boolean) => {
    const img = imgRef.current
    if (!img) return
    img.classList.toggle('is-animating', animate)
    img.style.transform = `translate(${nextPan.x}px, ${nextPan.y}px) scale(${nextScale})`
  }, [])

  const zoomAt = useCallback((nextScale: number, clientX: number, clientY: number, animate = false) => {
    const stage = stageRef.current
    if (!stage) return
    const rect = stageRect.current || stage.getBoundingClientRect()
    stageRect.current = rect
    const originX = clientX - rect.left - rect.width / 2
    const originY = clientY - rect.top - rect.height / 2
    const next = zoomAroundPoint({
      currentScale: scaleRef.current,
      nextScale,
      panX: panRef.current.x,
      panY: panRef.current.y,
      originX,
      originY,
    })
    scaleRef.current = next.scale
    panRef.current = { x: next.panX, y: next.panY }
    applyTransform(next.scale, panRef.current, animate)
    if (!interacting.current) {
      setScale(next.scale)
      setPan({ x: next.panX, y: next.panY })
    }
  }, [applyTransform])

  const requestClose = useCallback(() => {
    if (closing) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    setClosing(true)
    window.setTimeout(onClose, 180)
  }, [closing, onClose])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (nailIndex != null) return
      if (event.key === 'Escape') requestClose()
      if (event.key === 'ArrowRight' && photos.length > 1) {
        changePhoto((index + 1) % photos.length)
      }
      if (event.key === 'ArrowLeft' && photos.length > 1) {
        changePhoto((index - 1 + photos.length) % photos.length)
      }
      if (event.key === '+' || event.key === '=') {
        const stage = stageRef.current
        if (!stage) return
        const rect = stage.getBoundingClientRect()
        zoomAt(scaleRef.current + 0.4, rect.left + rect.width / 2, rect.top + rect.height / 2, true)
      }
      if (event.key === '-' || event.key === '_') {
        const stage = stageRef.current
        if (!stage) return
        const rect = stage.getBoundingClientRect()
        zoomAt(scaleRef.current - 0.4, rect.left + rect.width / 2, rect.top + rect.height / 2, true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [changePhoto, index, nailIndex, photos.length, requestClose, zoomAt])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta = event.deltaY > 0 ? -0.2 : 0.2
      zoomAt(scaleRef.current + delta, event.clientX, event.clientY, true)
    }
    stage.addEventListener('wheel', onWheel, { passive: false })
    return () => stage.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  function pointerList() {
    return [...pointers.current.values()]
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    stageRect.current = event.currentTarget.getBoundingClientRect()
    interacting.current = true
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = pointerList()
    if (points.length === 2) {
      pinchStart.current = {
        distance: pinchDistance(
          { clientX: points[0].x, clientY: points[0].y },
          { clientX: points[1].x, clientY: points[1].y },
        ),
        scale: scaleRef.current,
      }
      dragStart.current = null
      swipeStart.current = null
      return
    }
    if (scaleRef.current > 1.02) {
      dragStart.current = {
        x: event.clientX,
        y: event.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      }
    } else {
      swipeStart.current = { x: event.clientX, y: event.clientY }
      swipeDelta.current = { dx: 0, dy: 0 }
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = pointerList()
    if (points.length === 2 && pinchStart.current) {
      const distance = pinchDistance(
        { clientX: points[0].x, clientY: points[0].y },
        { clientX: points[1].x, clientY: points[1].y },
      )
      const nextScale = clampZoom(pinchStart.current.scale * (distance / pinchStart.current.distance))
      const midX = (points[0].x + points[1].x) / 2
      const midY = (points[0].y + points[1].y) / 2
      zoomAt(nextScale, midX, midY)
      return
    }
    if (dragStart.current && scaleRef.current > 1.02) {
      const nextPan = {
        x: dragStart.current.panX + (event.clientX - dragStart.current.x),
        y: dragStart.current.panY + (event.clientY - dragStart.current.y),
      }
      panRef.current = nextPan
      applyTransform(scaleRef.current, nextPan, false)
    }
    if (swipeStart.current) {
      swipeDelta.current = {
        dx: event.clientX - swipeStart.current.x,
        dy: event.clientY - swipeStart.current.y,
      }
    }
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    if (pointers.current.size < 2) pinchStart.current = null

    const now = Date.now()
    const isTap =
      dragStart.current == null ||
      (Math.abs(event.clientX - (dragStart.current?.x || event.clientX)) < 8 &&
        Math.abs(event.clientY - (dragStart.current?.y || event.clientY)) < 8)

    if (swipeStart.current && scaleRef.current <= 1.02) {
      const moved = swipeDelta.current.dx !== 0 || swipeDelta.current.dy !== 0
      const dx = moved ? swipeDelta.current.dx : event.clientX - swipeStart.current.x
      const dy = moved ? swipeDelta.current.dy : event.clientY - swipeStart.current.y
      if (isViewerDismissSwipe(dx, dy)) {
        swipeStart.current = null
        dragStart.current = null
        interacting.current = false
        requestClose()
        return
      }
      if (photos.length > 1 && Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy)) {
        changePhoto(dx < 0 ? (index + 1) % photos.length : (index - 1 + photos.length) % photos.length)
        swipeStart.current = null
        dragStart.current = null
        interacting.current = false
        return
      }
    }

    if (isTap && pointers.current.size === 0) {
      const img = imgRef.current
      if (
        img &&
        scaleRef.current <= 1.02 &&
        !pointInRect(event.clientX, event.clientY, containedImageRect(img))
      ) {
        swipeStart.current = null
        dragStart.current = null
        interacting.current = false
        requestClose()
        return
      }
      if (now - lastTap.current < DOUBLE_TAP_MS) {
        zoomAt(nextDoubleTapZoom(scaleRef.current), event.clientX, event.clientY, true)
        lastTap.current = 0
      } else {
        lastTap.current = now
      }
    }

    dragStart.current = null
    swipeStart.current = null
    if (pointers.current.size === 0) {
      interacting.current = false
      setScale(scaleRef.current)
      setPan(panRef.current)
    }
  }

  if (!photo || typeof document === 'undefined') return null

  return createPortal(
    <div className={`photo-viewer${closing ? ' is-closing' : ''}`} role="dialog" aria-modal="true" aria-label={photo.alt}>
      <div className="photo-viewer-toolbar">
        <p className="photo-viewer-count">
          Photo {index + 1} of {photos.length}
        </p>
        <div className="photo-viewer-toolbar-actions">
          <div className="photo-viewer-zoom">
            <button
              className="photo-viewer-icon"
              type="button"
              aria-label="Zoom out"
              onClick={() => {
                const stage = stageRef.current
                if (!stage) return
                const rect = stage.getBoundingClientRect()
                zoomAt(scale - 0.5, rect.left + rect.width / 2, rect.top + rect.height / 2, true)
              }}
            >
              <ViewerIcon name="minus" />
            </button>
            <button
              className="photo-viewer-icon"
              type="button"
              aria-label="Zoom in"
              onClick={() => {
                const stage = stageRef.current
                if (!stage) return
                const rect = stage.getBoundingClientRect()
                zoomAt(scale + 0.5, rect.left + rect.width / 2, rect.top + rect.height / 2, true)
              }}
            >
              <ViewerIcon name="plus" />
            </button>
          </div>
          <ViewerCloseButton label="Close photo" onClick={requestClose} />
        </div>
      </div>

      <div
        ref={stageRef}
        className="photo-viewer-stage"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {photos.map((item, itemIndex) => {
          const active = itemIndex === index
          return (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`${item.url}-${itemIndex}`}
              ref={active ? imgRef : undefined}
              className={active ? 'is-active' : 'is-inactive'}
              src={item.url}
              alt={active ? item.alt : ''}
              aria-hidden={!active}
              draggable={false}
              decoding="async"
              loading="eager"
              style={active ? { transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})` } : undefined}
            />
          )
        })}
      </div>

      {photos.length > 1 ? (
        <>
          <button
            className="photo-viewer-nav photo-viewer-prev"
            type="button"
            aria-label="Previous photo"
            onClick={() => changePhoto((index - 1 + photos.length) % photos.length)}
          >
            <ViewerIcon name="prev" />
          </button>
          <button
            className="photo-viewer-nav photo-viewer-next"
            type="button"
            aria-label="Next photo"
            onClick={() => changePhoto((index + 1) % photos.length)}
          >
            <ViewerIcon name="next" />
          </button>
        </>
      ) : null}

      <div className="photo-viewer-footer">
        {detailStrip?.url ? (
          <div className="photo-viewer-strip-wrap">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="photo-viewer-strip"
              src={detailStrip.url}
              alt={detailStrip.alt || 'Close-up nail strip'}
              decoding="async"
            />
            <div className="detail-strip-hits">
              {nailSlices.map((slice) => (
                <button
                  key={slice.index}
                  className="detail-strip-hit"
                  type="button"
                  style={{
                    left: `${slice.x * 100}%`,
                    top: `${slice.y * 100}%`,
                    width: `${slice.width * 100}%`,
                    height: `${slice.height * 100}%`,
                  }}
                  aria-label={`Zoom nail ${slice.index + 1} of ${nailSlices.length}`}
                  onClick={() => setNailIndex(slice.index)}
                />
              ))}
            </div>
          </div>
        ) : null}
        {share ? (
          <ShareButton
            title={share.title}
            text={share.text}
            path={share.path}
            photoUrl={share.photoUrl || photos[0]?.url}
            stripUrl={share.stripUrl || detailStrip?.url}
          />
        ) : null}
        <p className="meta">Pinch, double-tap, or use the zoom buttons. Swipe or tap arrows to change photos. Swipe down or tap Close to exit.</p>
      </div>
      {nailIndex != null && detailStrip?.url ? (
        <NailStripViewer
          src={detailStrip.url}
          alt={detailStrip.alt || 'Close-up nail strip'}
          slices={nailSlices}
          index={nailIndex}
          onClose={() => setNailIndex(null)}
          onIndexChange={setNailIndex}
        />
      ) : null}
    </div>,
    document.body,
  )
}
