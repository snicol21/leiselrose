import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { BackBreadcrumbBar } from '@/components/BackBreadcrumbBar'
import { HeartButton } from '@/components/HeartButton'
import { LookbookPhotos } from '@/components/LookbookPhotos'
import { ShareButton } from '@/components/ShareButton'
import { formatDate } from '@/lib/analytics'
import { nailSetTagLabel } from '@/lib/constants'
import { shareImageUrl } from '@/lib/media'
import { getPublicShareSet } from '@/lib/queries'
import { SITE_NAME } from '@/lib/site'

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

  const description = [set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Finished nail set'
  const ogImage = share
    ? `/sets/${id}/opengraph-image?share=${encodeURIComponent(share)}`
    : undefined

  return {
    title: set.title,
    description: `${set.title} · ${description} · ${SITE_NAME}`,
    openGraph: {
      title: `${set.title} · ${SITE_NAME}`,
      description,
      url: sharePath(id, share),
      type: 'website',
      siteName: SITE_NAME,
      ...(ogImage
        ? { images: [{ url: ogImage, width: 1200, height: 630, alt: `${set.title} by ${SITE_NAME}` }] }
        : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title: `${set.title} · ${SITE_NAME}`,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  }
}

export default async function PublicShareSetPage({ params, searchParams }: SharePageProps) {
  const { id } = await params
  const { share } = await searchParams
  const set = await getPublicShareSet(id, share)
  if (!set) notFound()

  return (
    <article className="share-set">
      <BackBreadcrumbBar currentLabel={set.title} />
      <p className="kicker">Leisel Rose</p>
      <h1 className="page-title">{set.title}</h1>
      <p className="lede">
        {[set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Finished set'}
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
        share={{
          title: set.title,
          path: set.sharePath,
          text: `${set.title} by Leisel Rose`,
          photoUrl: shareImageUrl(set.photos),
        }}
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
