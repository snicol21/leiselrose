'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CardPhotoActions } from './CardPhotoActions'
import { CardTagRow } from './CardTagRow'
import { HeartButton } from './HeartButton'
import { PhotoViewer } from './PhotoViewer'
import { SetMedia } from './SetMedia'
import { lookbookSetTagLabels } from '@/lib/card-tags'
import type { PublicLookbookSet } from '@/lib/privacy'
import { shareImageUrl } from '@/lib/media'

export function SetCard({
  set,
  href,
  editHref,
  sharePath,
  headingLevel = 3,
  eager = false,
}: {
  set: PublicLookbookSet
  href?: string
  editHref?: string
  sharePath?: string
  headingLevel?: 2 | 3
  eager?: boolean
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const photo = set.photos[0]
  const [active, setActive] = useState<number | null>(null)
  const details = (
    <>
      <Heading>{set.title}</Heading>
      <p className="meta">
        {[set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Details coming soon'}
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
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : 'low'}
    />
  ) : null

  return (
    <article className="card">
      <div className="card-media">
        {photo ? (
          href ? (
            <Link className="photo-open" href={href} aria-label={`View ${set.title}`}>
              {photoMedia}
            </Link>
          ) : (
            <button
              className="photo-open"
              type="button"
              onClick={() => setActive(0)}
              aria-label={`View photos for ${set.title}`}
            >
              {photoMedia}
            </button>
          )
        ) : (
          <div className="card-photo" />
        )}
        <CardPhotoActions
          title={set.title}
          sharePath={sharePath}
          photoUrl={shareImageUrl(set.photos)}
          editHref={editHref}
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
        <div className="card-heart-row">
          <HeartButton
            setId={set.id}
            title={set.title}
            hearted={Boolean(set.hearted)}
            count={set.heartCount || 0}
          />
        </div>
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
