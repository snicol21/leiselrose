import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { LookbookPhotos } from '@/components/LookbookPhotos'
import { ShareButton } from '@/components/ShareButton'
import { formatDate, formatDuration } from '@/lib/analytics'
import { nailSetTagLabel } from '@/lib/constants'
import { appUrl } from '@/lib/invites'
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

  const description = [set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Finished nail set'
  const image = set.photos[0]?.url
  const imageUrl = image ? (image.startsWith('http') ? image : appUrl(image)) : undefined

  return {
    title: set.title,
    description: `${set.title} · ${description} · Leisel Rose`,
    openGraph: {
      title: `${set.title} · Leisel Rose`,
      description,
      url: appUrl(sharePath(id, share)),
      type: 'website',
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

export default async function PublicShareSetPage({ params, searchParams }: SharePageProps) {
  const { id } = await params
  const { share } = await searchParams
  const set = await getPublicShareSet(id, share)
  if (!set) notFound()

  return (
    <article className="share-set">
      <p className="kicker">Leisel Rose</p>
      <h1 className="page-title">{set.title}</h1>
      <p className="lede">
        {[set.shape, set.length, set.technique, set.durationMinutes ? formatDuration(set.durationMinutes) : '']
          .filter(Boolean)
          .join(' · ') || 'Finished set'}
      </p>
      <p className="meta">{formatDate(set.completedAt)}</p>
      <LookbookPhotos
        photos={set.photos}
        detailStrip={set.detailStrip}
        share={{ title: set.title, path: set.sharePath, text: `${set.title} by Leisel Rose` }}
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
        />
        <Link className="btn btn-ghost" href="/lookbook">
          <ActionIcon name="back" />
          Browse the lookbook
        </Link>
      </div>
    </article>
  )
}
