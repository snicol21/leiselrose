'use client'

import { useState, type ReactNode } from 'react'
import { DetailStrip } from './DetailStrip'
import { PhotoViewer } from './PhotoViewer'
import { SetMedia } from './SetMedia'
import { isVideoMedia, shareImageUrl } from '@/lib/media'
import type { NailStripSlice } from '@/lib/nail-strip-slice'

type Photo = { url: string; alt: string; mimeType?: string | null; filename?: string | null }

export function LookbookPhotos({
  photos,
  share,
  layout = 'grid',
  actions,
  detailStrip,
  detailStripSlices,
}: {
  photos: Photo[]
  share?: { title: string; path: string; text?: string; photoUrl?: string | null; stripUrl?: string | null }
  layout?: 'grid' | 'thumbs' | 'single'
  actions?: ReactNode
  detailStrip?: Photo | null
  detailStripSlices?: NailStripSlice[] | null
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
            <SetMedia
              media={photo}
              className={
                layout === 'thumbs' ? 'history-thumb' : layout === 'single' ? 'card-photo' : 'detail-photo card'
              }
              alt={photo.alt}
              compactBadge={layout === 'thumbs'}
            />
          </button>
        ))}
        {actions}
      </div>
      <DetailStrip photo={detailStrip} slices={detailStripSlices} />
      {active != null ? (
        <PhotoViewer
          photos={photos}
          index={active}
          share={
            share
              ? {
                  ...share,
                  photoUrl:
                    share.photoUrl && !isVideoMedia({ url: share.photoUrl })
                      ? share.photoUrl
                      : shareImageUrl(photos),
                  stripUrl: share.stripUrl || detailStrip?.url,
                }
              : undefined
          }
          detailStrip={detailStrip}
          detailStripSlices={detailStripSlices}
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </>
  )
}
