'use client'

import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'
import { CardPhotoActions } from './CardPhotoActions'
import { CardTagRow } from './CardTagRow'
import { PhotoViewer } from './PhotoViewer'
import { SetCoverMark } from './SetCoverMark'
import { SetMedia } from './SetMedia'
import { SetMediaTap } from './SetMediaTap'
import { lookbookSetTagLabels } from '@/lib/card-tags'
import { nailTechniqueLabel } from '@/lib/constants'
import { RETURNING_COVER_EVENT, getReturningCoverSetId } from '@/lib/motion'
import type { PublicLookbookSet } from '@/lib/privacy'
import { isVideoMedia, shareImageUrl } from '@/lib/media'

function subscribeReturningCover(onStoreChange: () => void) {
  window.addEventListener(RETURNING_COVER_EVENT, onStoreChange)
  return () => window.removeEventListener(RETURNING_COVER_EVENT, onStoreChange)
}

export function SetCard({
  set,
  href,
  editHref,
  sharePath,
  headingLevel = 3,
  eager = false,
  lcpPoster = false,
  onHeartChange,
  size = 'default',
}: {
  set: PublicLookbookSet
  href?: string
  editHref?: string
  sharePath?: string
  headingLevel?: 2 | 3
  eager?: boolean
  lcpPoster?: boolean
  onHeartChange?: (next: { hearted: boolean; count: number }) => void
  size?: 'default' | 'compact'
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const photo = set.photos[0]
  const photoLabel = photo && isVideoMedia(photo) ? `View ${set.title}, Video` : `View ${set.title}`
  const photosLabel =
    photo && isVideoMedia(photo) ? `View photos for ${set.title}, Video` : `View photos for ${set.title}`
  const [active, setActive] = useState<number | null>(null)
  const returningCover = useSyncExternalStore(
    subscribeReturningCover,
    () => getReturningCoverSetId() === String(set.id),
    () => false,
  )
  const details = (
    <>
      <Heading>{set.title}</Heading>
      <p className="meta">
        {[set.shape, set.length, nailTechniqueLabel(set.technique)].filter(Boolean).join(' · ') || 'Details coming soon'}
      </p>
      <CardTagRow tags={lookbookSetTagLabels(set)} />
    </>
  )
  const photoMedia = photo ? (
    <SetMedia
      media={photo}
      className="card-photo"
      alt={photo.alt}
      display="card"
      loading={eager || returningCover ? 'eager' : 'lazy'}
      fetchPriority={eager || returningCover ? 'high' : 'auto'}
      playback={returningCover ? 'still' : undefined}
      lcpPoster={lcpPoster || returningCover}
    />
  ) : null
  const cover = href && photoMedia ? <SetCoverMark setId={set.id}>{photoMedia}</SetCoverMark> : photoMedia

  return (
    <article className={size === 'compact' ? 'card card-compact' : 'card'}>
      <div className="card-media">
        {photo ? (
          href ? (
            <SetMediaTap setId={set.id} href={href}>
              <Link className="photo-open" href={href} aria-label={photoLabel}>
                {cover}
              </Link>
            </SetMediaTap>
          ) : (
            <SetMediaTap setId={set.id} onSingleActivate={() => setActive(0)}>
              <button
                className="photo-open"
                type="button"
                onClick={() => setActive(0)}
                aria-label={photosLabel}
              >
                {photoMedia}
              </button>
            </SetMediaTap>
          )
        ) : (
          <div className="card-photo" />
        )}
        <CardPhotoActions
          title={set.title}
          sharePath={sharePath}
          photoUrl={shareImageUrl(set.photos)}
          editHref={editHref}
          setId={set.id}
          hearted={Boolean(set.hearted)}
          heartCount={set.heartCount || 0}
          onHeartChange={onHeartChange}
        />
      </div>
      <div className="card-body">
        {href ? (
          <Link className="card-link" href={href}>
            {details}
          </Link>
        ) : (
          details
        )}
      </div>
      {!href && active != null ? (
        <PhotoViewer
          photos={set.photos}
          index={active}
          share={
            sharePath
              ? {
                  title: set.title,
                  path: sharePath,
                  text: `${set.title} by Leisel Rose`,
                  photoUrl: shareImageUrl(set.photos),
                }
              : undefined
          }
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </article>
  )
}
