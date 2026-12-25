'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { nailSliceStyle, nailStripSlices, type NailStripSlice } from '@/lib/nail-strip-slice'
import { isViewerDismissSwipe, pointInRect } from '@/lib/viewer-dismiss'
import { ViewerCloseButton } from './ViewerCloseButton'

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
      <img src={src} alt={alt} draggable={false} style={nailSliceStyle(slice)} />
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
  const closeRef = useRef<HTMLButtonElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const swipeStart = useRef<{ x: number; y: number } | null>(null)
  const swipeFromThumbs = useRef(false)
  const slice = slices[index] || slices[0]

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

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
      className="nail-zoom"
      role="dialog"
      aria-modal="true"
      aria-label={`${alt} nail zoom`}
      onPointerDown={(event) => {
        swipeStart.current = { x: event.clientX, y: event.clientY }
        swipeFromThumbs.current =
          event.target instanceof Element && Boolean(event.target.closest('.nail-zoom-thumbs'))
      }}
      onPointerUp={(event) => {
        const start = swipeStart.current
        const fromThumbs = swipeFromThumbs.current
        swipeStart.current = null
        swipeFromThumbs.current = false
        if (!start) return
        const dx = event.clientX - start.x
        const dy = event.clientY - start.y
        if (isViewerDismissSwipe(dx, dy)) {
          onClose()
          return
        }
        if (!fromThumbs && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) onIndexChange(Math.min(slices.length - 1, index + 1))
          else onIndexChange(Math.max(0, index - 1))
          return
        }
        if (Math.abs(dx) >= 8 || Math.abs(dy) >= 8) return
        const frame = frameRef.current?.getBoundingClientRect()
        if (frame && !pointInRect(event.clientX, event.clientY, frame)) {
          const target = event.target
          if (target instanceof Element && target.closest('button, a')) return
          onClose()
        }
      }}
      onPointerCancel={() => {
        swipeStart.current = null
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
          ‹
        </button>
        <div className="nail-zoom-track">
          <div className="nail-zoom-slide">
            <div className="nail-zoom-frame" ref={frameRef}>
              <NailSlice src={src} slice={slice} alt={`${alt}, nail ${slice.index + 1}`} />
            </div>
          </div>
        </div>
        <button
          className="photo-viewer-nav photo-viewer-next"
          type="button"
          aria-label="Next nail"
          disabled={index === slices.length - 1}
          onClick={() => onIndexChange(Math.min(slices.length - 1, index + 1))}
        >
          ›
        </button>
      </div>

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

export function useNailStripSlices(src: string | undefined) {
  const [slices, setSlices] = useState(() => nailStripSlices(0, 0))

  useEffect(() => {
    if (!src) return
    const image = new Image()
    image.onload = () => {
      setSlices(nailStripSlices(image.naturalWidth, image.naturalHeight))
    }
    image.src = src
  }, [src])

  return slices
}
