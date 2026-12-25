import Link from 'next/link'
import { ActionIcon } from './ActionIcon'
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
  const content = (
    <>
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="card-photo" src={photo.url} alt={photo.alt} />
      ) : (
        <div className="card-photo" />
      )}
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
    </>
  )

  const card = href ? (
    <Link className="card-link" href={href}>
      {content}
    </Link>
  ) : (
    content
  )

  return (
    <article className="card">
      {card}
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
    </article>
  )
}
