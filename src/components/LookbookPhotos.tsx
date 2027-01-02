'use client'

import { useState, type ReactNode } from 'react'
import { PhotoViewer } from './PhotoViewer'
import { SetCoverMark } from './SetCoverMark'
import { SetMedia } from './SetMedia'
import { SetMediaTap } from './SetMediaTap'
import { isVideoMedia, shareImageUrl } from '@/lib/media'

type Photo = {
  url: string
  alt: string
  mimeType?: string | null
  filename?: string | null
  cardUrl?: string | null
  thumbUrl?: string | null
  focalX?: number | null
  focalY?: number | null
  focalZoom?: number | null
  blurDataURL?: string | null
  dominantColor?: string | null
  renditionUrl?: string | null
  renditionFilename?: string | null
}

export function LookbookPhotos({
  photos,
  share,
  layout = 'grid',
  actions,
  coverSetId,
}: {
  photos: Photo[]
  share?: { title: string; path: string; text?: string; photoUrl?: string | null }
  layout?: 'grid' | 'thumbs' | 'single'
  actions?: ReactNode
  coverSetId?: string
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
        {photos.map((photo, index) => {
          const media = (
            <SetMedia
              media={photo}
              className={
                layout === 'thumbs' ? 'history-thumb' : layout === 'single' ? 'card-photo' : 'detail-photo card'
              }
              alt={photo.alt}
              compactBadge={layout === 'thumbs'}
              display={layout === 'thumbs' ? 'thumb' : 'card'}
              playback="auto"
              loading={index < 4 ? 'eager' : 'lazy'}
              fetchPriority={index < 4 ? 'high' : 'auto'}
              lcpPoster={index === 0}
            />
          )
          const button = (
            <button
              key={`${photo.url}-${index}`}
              className={layout === 'thumbs' ? 'photo-open history-thumb-open' : 'photo-open'}
              type="button"
              onClick={() => setActive(index)}
              aria-label={
                layout !== 'thumbs' && isVideoMedia(photo)
                  ? `View photo ${index + 1}, Video`
                  : `View photo ${index + 1}`
              }
            >
              {coverSetId && index === 0 ? <SetCoverMark setId={coverSetId}>{media}</SetCoverMark> : media}
            </button>
          )
          if (!coverSetId) return button
          return (
            <SetMediaTap key={`${photo.url}-${index}`} setId={coverSetId} onSingleActivate={() => setActive(index)}>
              {button}
            </SetMediaTap>
          )
        })}
        {actions}
      </div>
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
                }
              : undefined
          }
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </>
  )
}
