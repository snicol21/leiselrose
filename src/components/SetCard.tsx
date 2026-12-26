'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CardPhotoActions } from './CardPhotoActions'
import { DetailStrip } from './DetailStrip'
import { PhotoViewer } from './PhotoViewer'
import { SetMedia } from './SetMedia'
import type { PublicLookbookSet } from '@/lib/privacy'
import { formatDuration } from '@/lib/analytics'
import { nailSetTagLabel } from '@/lib/constants'
import { shareImageUrl } from '@/lib/media'

export function SetCard({
  set,
  href,
  editHref,
  sharePath,
  headingLevel = 3,
}: {
  set: PublicLookbookSet
  href?: string
  editHref?: string
  sharePath?: string
  headingLevel?: 2 | 3
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const photo = set.photos[0]
  const [active, setActive] = useState<number | null>(null)
  const details = (
    <div className="card-body">
      <Heading>{set.title}</Heading>
      <p className="meta">
        {[set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Details coming soon'}
      </p>
      {set.durationMinutes ? <p className="meta">{formatDuration(set.durationMinutes)}</p> : null}
      <div className="tag-row">
        {[...set.tags.map(nailSetTagLabel), ...set.colorTags, ...set.vibeTags].slice(0, 4).map((tag) => (
          <span className="tag" key={tag}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  )

  return (
    <article className="card">
      <div className="card-media">
        {photo ? (
          <button
            className="photo-open"
            type="button"
            onClick={() => setActive(0)}
            aria-label={`View photos for ${set.title}`}
          >
            <SetMedia media={photo} className="card-photo" alt={photo.alt} />
          </button>
        ) : (
          <div className="card-photo" />
        )}
        <CardPhotoActions
          title={set.title}
          sharePath={sharePath}
          photoUrl={shareImageUrl(set.photos)}
          stripUrl={set.detailStrip?.url}
          editHref={editHref}
        />
        <DetailStrip photo={set.detailStrip} compact />
      </div>
      {href ? (
        <Link className="card-link" href={href}>
          {details}
        </Link>
      ) : (
        details
      )}
      {active != null ? (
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
                  stripUrl: set.detailStrip?.url,
                }
              : undefined
          }
          detailStrip={set.detailStrip}
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </article>
  )
}
