import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { HeartButton } from '@/components/HeartButton'
import { LookbookPhotos } from '@/components/LookbookPhotos'
import { LookbookSetSwipe } from '@/components/LookbookSetSwipe'
import { PageHeading } from '@/components/SectionHeading'
import { ShareButton } from '@/components/ShareButton'
import { TagSparkle } from '@/components/TagSparkle'
import { formatDate } from '@/lib/analytics'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { lookbookSetTagLabels } from '@/lib/card-tags'
import { nailTechniqueLabel } from '@/lib/constants'
import { lookbookFiltersFromRecord, lookbookNeighborHrefs } from '@/lib/lookbook-neighbors'
import { shareImageUrl } from '@/lib/media'
import { lookbookPreviewMetadata } from '@/lib/og-share'
import { getPublicLookbook, getPublicLookbookSet } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  const set = await getPublicLookbookSet(id)
  if (!set) return { title: 'Set not found' }
  const description = [set.shape, set.length, nailTechniqueLabel(set.technique)].filter(Boolean).join(' · ') || 'Finished nail set'
  return lookbookPreviewMetadata({
    title: set.title,
    description,
    url: `/sets/${set.id}`,
  })
}

export default async function LookbookDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { id } = await params
  const [set, user, sets, query] = await Promise.all([
    getPublicLookbookSet(id),
    getCurrentUser(),
    getPublicLookbook(),
    searchParams,
  ])
  if (!set) notFound()
  const canEdit = isStaff(user)
  const neighbors = lookbookNeighborHrefs(sets, String(set.id), lookbookFiltersFromRecord(query))

  return (
    <article className="share-set">
      <LookbookSetSwipe prevHref={neighbors.prevHref} nextHref={neighbors.nextHref} />
      <PageHeading kicker="Lookbook set" title={set.title} />
      <p className="lede">
        {[set.shape, set.length, nailTechniqueLabel(set.technique)].filter(Boolean).join(' · ') || 'Finished set'}
      </p>
      <p className="meta">{formatDate(set.completedAt)}</p>
      <div className="set-heart-row">
        <HeartButton
          setId={set.id}
          title={set.title}
          hearted={Boolean(set.hearted)}
          count={set.heartCount || 0}
        />
      </div>
      <LookbookPhotos
        photos={set.photos}
        coverSetId={String(set.id)}
        share={{
          title: set.title,
          path: `/sets/${set.id}`,
          text: `${set.title} by Leisel Rose`,
          photoUrl: shareImageUrl(set.photos),
        }}
      />
      <div className="tag-row">
        {lookbookSetTagLabels(set).map((tag, index) => (
          <span className="tag" key={`${tag}-${index}`}>
            {tag}
            <TagSparkle label={tag} />
          </span>
        ))}
      </div>
      <div className="hero-actions">
        <ShareButton
          className="btn btn-primary"
          title={set.title}
          text={`${set.title} by Leisel Rose`}
          path={`/sets/${set.id}`}
          photoUrl={shareImageUrl(set.photos)}
        />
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
