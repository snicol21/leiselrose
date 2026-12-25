import Link from 'next/link'
import { notFound } from 'next/navigation'
import { formatDate, formatDuration } from '@/lib/analytics'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { nailSetTagLabel } from '@/lib/constants'
import { getPublicLookbookSet } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export default async function LookbookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [set, user] = await Promise.all([getPublicLookbookSet(id), getCurrentUser()])
  if (!set) notFound()
  const canEdit = isStaff(user)

  return (
    <article>
      <p className="kicker">Lookbook set</p>
      <h1>{set.title}</h1>
      <p className="lede">
        {[set.shape, set.length, set.technique, set.durationMinutes ? formatDuration(set.durationMinutes) : '']
          .filter(Boolean)
          .join(' · ') || 'Finished set'}
      </p>
      <p className="meta">{formatDate(set.completedAt)}</p>
      <div className="card-grid" style={{ marginTop: 18 }}>
        {set.photos.map((photo) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={photo.url} className="detail-photo card" src={photo.url} alt={photo.alt} />
        ))}
      </div>
      <div className="tag-row">
        {[...set.tags.map(nailSetTagLabel), ...set.colorTags, ...set.vibeTags].map((tag) => (
          <span className="tag" key={tag}>
            {tag}
          </span>
        ))}
      </div>
      <div className="hero-actions">
        <Link className="btn btn-ghost" href="/lookbook">
          Back to lookbook
        </Link>
        {canEdit ? (
          <Link className="btn btn-ghost" href={`/studio/sets/${set.id}`}>
            Edit
          </Link>
        ) : null}
      </div>
    </article>
  )
}
