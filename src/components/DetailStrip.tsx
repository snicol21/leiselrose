'use client'

import { useState } from 'react'
import { NailStripViewer, useNailStripSlices } from './NailStripViewer'
import type { NailStripSlice } from '@/lib/nail-strip-slice'
import type { PublicPhoto } from '@/lib/privacy'

export function DetailStrip({
  photo,
  slices: storedSlices,
  compact = false,
}: {
  photo?: PublicPhoto | null
  slices?: NailStripSlice[] | null
  compact?: boolean
}) {
  const [active, setActive] = useState<number | null>(null)
  const slices = useNailStripSlices(photo?.url, storedSlices)

  if (!photo?.url) return null

  return (
    <>
      <figure className={`detail-strip${compact ? ' is-compact' : ''}`}>
        <div className="detail-strip-frame">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt={photo.alt || 'Close-up nail strip'} />
          <div className="detail-strip-hits">
            {slices.map((slice) => (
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
                aria-label={`Zoom nail ${slice.index + 1} of ${slices.length}`}
                onClick={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  setActive(slice.index)
                }}
              />
            ))}
          </div>
        </div>
        {compact ? null : <figcaption className="detail-strip-hint">Tap any nail to zoom</figcaption>}
      </figure>
      {active != null ? (
        <NailStripViewer
          src={photo.url}
          alt={photo.alt || 'Close-up nail strip'}
          slices={slices}
          index={active}
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </>
  )
}
