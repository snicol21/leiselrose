import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { HeartButton } from '@/components/HeartButton'
import { LookbookPhotos } from '@/components/LookbookPhotos'
import { PageHeading } from '@/components/SectionHeading'
import { ShareButton } from '@/components/ShareButton'
import { TagSparkle } from '@/components/TagSparkle'
import { formatDate } from '@/lib/analytics'
import { lookbookSetTagLabels } from '@/lib/card-tags'
import { nailTechniqueLabel } from '@/lib/constants'
import { shareImageUrl } from '@/lib/media'
import { lookbookPreviewMetadata } from '@/lib/og-share'
import { getPublicShareSet } from '@/lib/queries'

export const dynamic = 'force-dynamic'

type SharePageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ share?: string }>
}

function sharePath(id: string, token?: string) {
  return token ? `/sets/${id}?share=${token}` : `/sets/${id}`
}

export async function generateMetadata({ params, searchParams }: SharePageProps): Promise<Metadata> {
  const { id } = await params
  const { share } = await searchParams
  const set = await getPublicShareSet(id, share)
  if (!set) {
    return {
      title: 'Set not found',
      robots: { index: false, follow: false },
    }
  }

  const description = [set.shape, set.length, nailTechniqueLabel(set.technique)].filter(Boolean).join(' · ') || 'Finished nail set'

  return lookbookPreviewMetadata({
    title: set.title,
    description,
    url: sharePath(id, share),
    ...(share ? { imagePath: `/og/sets/${id}?share=${encodeURIComponent(share)}` } : {}),
  })
}

export default async function PublicShareSetPage({ params, searchParams }: SharePageProps) {
  const { id } = await params
  const { share } = await searchParams
  const set = await getPublicShareSet(id, share)
  if (!set) notFound()

  return (
    <article className="share-set">
      <PageHeading kicker="Leisel Rose" title={set.title} />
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
        flourishMain
        photos={set.photos}
        share={{
          title: set.title,
          path: set.sharePath,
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
          path={set.sharePath}
          photoUrl={shareImageUrl(set.photos)}
        />
        <Link className="btn btn-ghost" href="/lookbook">
          <ActionIcon name="back" />
          Browse the lookbook
        </Link>
      </div>
    </article>
  )
}
