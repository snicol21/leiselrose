'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import {
  CARD_TAG_GAP_PX,
  CARD_TAG_MAX_VISIBLE,
  fitCardTagCount,
  initialCardTagVisibleCount,
} from '@/lib/card-tags'

type MeasureJob = () => void

const measureJobs = new Map<Element, MeasureJob>()
let sharedObserver: ResizeObserver | null = null
let measureFrame = 0
const pendingRows = new Set<Element>()

function flushMeasures() {
  measureFrame = 0
  const rows = [...pendingRows]
  pendingRows.clear()
  for (const row of rows) measureJobs.get(row)?.()
}

function scheduleMeasure(row: Element) {
  pendingRows.add(row)
  if (measureFrame) return
  measureFrame = requestAnimationFrame(flushMeasures)
}

function getSharedObserver() {
  if (sharedObserver || typeof ResizeObserver === 'undefined') return sharedObserver
  sharedObserver = new ResizeObserver((entries) => {
    for (const entry of entries) scheduleMeasure(entry.target)
  })
  return sharedObserver
}

function observeRow(row: Element, job: MeasureJob) {
  measureJobs.set(row, job)
  getSharedObserver()?.observe(row)
}

function unobserveRow(row: Element) {
  measureJobs.delete(row)
  pendingRows.delete(row)
  sharedObserver?.unobserve(row)
}

export function CardTagRow({ tags }: { tags: string[] }) {
  const rowRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const [visibleCount, setVisibleCount] = useState(() => initialCardTagVisibleCount(tags.length))

  const tagKey = tags.join('\u0001')

  useLayoutEffect(() => {
    const row = rowRef.current
    const measure = measureRef.current
    if (!row || !measure || tags.length === 0) return

    const update = () => {
      const pills = [...measure.querySelectorAll<HTMLElement>('[data-card-tag]')]
      const overflow = measure.querySelector<HTMLElement>('[data-card-tag-more]')
      const widths = pills.map((pill) => pill.offsetWidth)
      const overflowWidth = overflow?.offsetWidth ?? 28
      const next = fitCardTagCount(widths, row.clientWidth, overflowWidth, CARD_TAG_GAP_PX, CARD_TAG_MAX_VISIBLE)
      setVisibleCount((current) => (current === next ? current : next))
    }

    observeRow(row, update)
    scheduleMeasure(row)
    return () => unobserveRow(row)
  }, [tagKey, tags])

  if (!tags.length) {
    return <div className="tag-row card-tag-row" />
  }

  const visible = tags.slice(0, visibleCount)
  const hidden = tags.length - visible.length

  return (
    <div className="tag-row card-tag-row" ref={rowRef}>
      <span className="sr-only">{tags.join(', ')}</span>
      {visible.map((tag, index) => (
        <span className="tag" key={`${tag}-${index}`} aria-hidden="true">
          {tag}
        </span>
      ))}
      {hidden > 0 ? (
        <span className="tag tag-more" aria-hidden="true">
          +{hidden}
        </span>
      ) : null}
      <div className="card-tag-measure" ref={measureRef} aria-hidden="true">
        {tags.map((tag, index) => (
          <span className="tag" data-card-tag="" key={`measure-${tag}-${index}`}>
            {tag}
          </span>
        ))}
        <span className="tag tag-more" data-card-tag-more="">
          +{Math.max(tags.length - 1, 1)}
        </span>
      </div>
    </div>
  )
}
