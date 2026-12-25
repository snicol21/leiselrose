'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ActionIcon } from './ActionIcon'
import { PhotoViewer } from './PhotoViewer'
import { ShareButton } from './ShareButton'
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
      {href ? (
        <Link className="card-link" href={href}>
          {details}
        </Link>
      ) : (
        details
      )}
      {sharePath || editHref ? (
        <div className="card-admin">
          {sharePath ? <ShareButton title={set.title} text={`${set.title} by Leisel Rose`} path={sharePath} /> : null}
          {editHref ? (
            <Link className="btn btn-ghost" href={editHref}>
              <ActionIcon name="edit" />
              Edit
            </Link>
          ) : null}
        </div>
      ) : null}
      {active != null ? (
        <PhotoViewer
          key={set.photos[active]?.url || active}
          photos={set.photos}
          index={active}
          share={sharePath ? { title: set.title, path: sharePath, text: `${set.title} by Leisel Rose` } : undefined}
          onClose={() => setActive(null)}
          onIndexChange={setActive}
        />
      ) : null}
    </article>
  )
}
