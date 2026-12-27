import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { BackBreadcrumbBar } from '@/components/BackBreadcrumbBar'
import { HeartButton } from '@/components/HeartButton'
import { LookbookPhotos } from '@/components/LookbookPhotos'
import { ShareButton } from '@/components/ShareButton'
import { formatDate } from '@/lib/analytics'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { nailSetTagLabel } from '@/lib/constants'
import { shareImageUrl } from '@/lib/media'
import { getPublicLookbookSet } from '@/lib/queries'
import { SITE_NAME } from '@/lib/site'
import {
  LOOKBOOK_QUERY_COOKIE,
  decodeLookbookQueryCookieValue,
  lookbookListHref,
} from '@/lib/lookbook-filters'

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
  return {
    title: set.title,
    description: `${set.title} · ${description} · ${SITE_NAME}`,
    openGraph: {
      title: `${set.title} · ${SITE_NAME}`,
      description,
      url: `/sets/${set.id}`,
      type: 'website',
      siteName: SITE_NAME,
    },
    twitter: {
      card: 'summary_large_image',
      title: `${set.title} · ${SITE_NAME}`,
      description,
    },
  }
}

export default async function LookbookDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const [set, user, cookieStore] = await Promise.all([
    getPublicLookbookSet(id),
    getCurrentUser(),
    cookies(),
  ])
  if (!set) notFound()
  const canEdit = isStaff(user)
  const lookbookQuery = decodeLookbookQueryCookieValue(cookieStore.get(LOOKBOOK_QUERY_COOKIE)?.value)

  return (
    <article className="share-set">
      <BackBreadcrumbBar
        currentLabel={set.title}
        fallbackHref={lookbookListHref(lookbookQuery)}
        lookbookQuery={lookbookQuery}
      />
      <p className="kicker">Lookbook set</p>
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
          path: `/sets/${set.id}`,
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
