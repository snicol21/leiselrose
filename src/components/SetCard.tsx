'use client'

import Link from 'next/link'
import { useState } from 'react'
import { CardPhotoActions } from './CardPhotoActions'
import { DetailStrip } from './DetailStrip'
import { PhotoViewer } from './PhotoViewer'
import type { PublicLookbookSet } from '@/lib/privacy'
import { formatDuration } from '@/lib/analytics'
import { nailSetTagLabel } from '@/lib/constants'

export function SetCard({
  set,
  href,
  editHref,
  sharePath,
}: {
  set: PublicLookbookSet
  href?: string
  editHref?: string
  sharePath?: string
}) {
  const photo = set.photos[0]
  const [active, setActive] = useState<number | null>(null)
  const details = (
    <div className="card-body">
      <h3>{set.title}</h3>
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
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="card-photo" src={photo.url} alt={photo.alt} />
          </button>
        ) : (
          <div className="card-photo" />
        )}
        <CardPhotoActions
          title={set.title}
          sharePath={sharePath}
          photoUrl={photo?.url}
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
          key={set.photos[active]?.url || active}
          photos={set.photos}
          index={active}
          share={
            sharePath
              ? {
                  title: set.title,
                  path: sharePath,
                  text: `${set.title} by Leisel Rose`,
                  photoUrl: set.photos[0]?.url,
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
