import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { LookbookPhotos } from '@/components/LookbookPhotos'
import { ShareButton } from '@/components/ShareButton'
import { formatDate, formatDuration } from '@/lib/analytics'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { nailSetTagLabel } from '@/lib/constants'
import { appUrl } from '@/lib/invites'
import { getPublicLookbookSet } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const set = await getPublicLookbookSet(id)
  if (!set) return { title: 'Set not found' }
  const description = [set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Finished nail set'
  const image = set.photos[0]?.url
  const imageUrl = image ? (image.startsWith('http') ? image : appUrl(image)) : undefined
  return {
    title: set.title,
    description: `${set.title} · ${description} · Leisel Rose`,
    openGraph: {
      title: `${set.title} · Leisel Rose`,
      description,
      url: appUrl(`/sets/${set.id}`),
      images: imageUrl ? [{ url: imageUrl, alt: set.photos[0]?.alt || set.title }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${set.title} · Leisel Rose`,
      description,
      images: imageUrl ? [imageUrl] : undefined,
    },
  }
}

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
      <LookbookPhotos
        photos={set.photos}
        detailStrip={set.detailStrip}
        share={{ title: set.title, path: `/sets/${set.id}`, text: `${set.title} by Leisel Rose` }}
      />
      <div className="tag-row">
        {[...set.tags.map(nailSetTagLabel), ...set.colorTags, ...set.vibeTags].map((tag) => (
          <span className="tag" key={tag}>
            {tag}
          </span>
        ))}
      </div>
      <div className="hero-actions">
        <ShareButton
          className="btn btn-primary"
          title={set.title}
          text={`${set.title} by Leisel Rose`}
          path={`/sets/${set.id}`}
        />
        <Link className="btn btn-ghost" href="/lookbook">
          <ActionIcon name="back" />
          Back to lookbook
        </Link>
        {canEdit ? (
          <Link className="btn btn-ghost" href={`/studio/sets/${set.id}`}>
            <ActionIcon name="edit" />
            Edit
          </Link>
        ) : null}
      </div>
    </article>
  )
}
