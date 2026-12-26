'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import {
  CARD_TAG_GAP_PX,
  CARD_TAG_MAX_VISIBLE,
  fitCardTagCount,
  initialCardTagVisibleCount,
} from '@/lib/card-tags'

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
      const widths = pills.map((pill) => pill.getBoundingClientRect().width)
      const overflowWidth = overflow?.getBoundingClientRect().width ?? 28
      setVisibleCount(
        fitCardTagCount(widths, row.clientWidth, overflowWidth, CARD_TAG_GAP_PX, CARD_TAG_MAX_VISIBLE),
      )
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(row)
    return () => observer.disconnect()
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
