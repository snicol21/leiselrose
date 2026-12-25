'use client'

import { useState, type ReactNode } from 'react'
import { PhotoViewer } from './PhotoViewer'

type Photo = { url: string; alt: string }

export function LookbookPhotos({
  photos,
  share,
  layout = 'grid',
  actions,
}: {
  photos: Photo[]
  share?: { title: string; path: string; text?: string }
  layout?: 'grid' | 'thumbs' | 'single'
  actions?: ReactNode
}) {
  const [active, setActive] = useState<number | null>(null)

  if (!photos.length) return null

  return (
    <>
      <div
        className={
          layout === 'thumbs'
            ? 'history-thumbs card-media'
            : layout === 'single'
              ? 'photo-single card-media'
              : 'card-grid lookbook-photos'
        }
      >
        {photos.map((photo, index) => (
          <button
            key={`${photo.url}-${index}`}
            className="photo-open"
            type="button"
            onClick={() => setActive(index)}
            aria-label={`View photo ${index + 1}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={
                layout === 'thumbs' ? 'history-thumb' : layout === 'single' ? 'card-photo' : 'detail-photo card'
              }
              src={photo.url}
              alt={photo.alt}
            />
          </button>
        ))}
        {actions}
      </div>
      {active != null ? (
        <PhotoViewer
          key={photos[active]?.url || active}
          photos={photos}
          index={active}
          share={share}
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </>
  )
}
