'use client'

import { useState, type ReactNode } from 'react'
import { DetailStrip } from './DetailStrip'
import { PhotoViewer } from './PhotoViewer'

type Photo = { url: string; alt: string }

export function LookbookPhotos({
  photos,
  share,
  layout = 'grid',
  actions,
  detailStrip,
}: {
  photos: Photo[]
  share?: { title: string; path: string; text?: string; photoUrl?: string | null; stripUrl?: string | null }
  layout?: 'grid' | 'thumbs' | 'single'
  actions?: ReactNode
  detailStrip?: Photo | null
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
            className={layout === 'thumbs' ? 'photo-open history-thumb-open' : 'photo-open'}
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
      <DetailStrip photo={detailStrip} />
      {active != null ? (
        <PhotoViewer
          photos={photos}
          index={active}
          share={
            share
              ? {
                  ...share,
                  photoUrl: share.photoUrl || photos[0]?.url,
                  stripUrl: share.stripUrl || detailStrip?.url,
                }
              : undefined
          }
          detailStrip={detailStrip}
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </>
  )
}
