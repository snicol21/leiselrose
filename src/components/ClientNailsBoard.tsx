import Link from 'next/link'
import { ActionIcon } from './ActionIcon'
import { EmptyState } from './EmptyState'
import { FetchErrorState, SkeletonScreen, TimelineSkeleton } from './Skeleton'
import { LookbookPhotos } from './LookbookPhotos'
import { ShareButton } from './ShareButton'
import { formatDate, formatDisplayMoney } from '@/lib/analytics'
import { resolveListViewState } from '@/lib/list-view-state'
import { shareImageUrl } from '@/lib/media'
import { parseStripSlices } from '@/lib/nail-strip-slice'
import { mediaUrl } from '@/lib/privacy'
import { sharePathForSet } from '@/lib/share'
import type { Media, NailSet } from '@/payload-types'

export function ClientNailsBoard({
  sets,
  emptyTitle = 'No sets yet',
  emptyBody = 'After your appointment, finished sets and photo-card receipts will appear here.',
  showEmptyLookbookLink = true,
  loaded = true,
  error = null,
}: {
  sets: NailSet[]
  emptyTitle?: string
  emptyBody?: string
  showEmptyLookbookLink?: boolean
  loaded?: boolean
  error?: string | null
}) {
  const view = resolveListViewState({ loaded, error, count: sets.length })

  if (view === 'loading') {
    return (
      <SkeletonScreen label="Loading sets">
        <TimelineSkeleton />
      </SkeletonScreen>
    )
  }

  if (view === 'error') {
    return (
      <FetchErrorState
        title="Could not load sets"
        body={error || 'Give it another try in a moment.'}
      />
    )
  }

  return (
    <>
      <div className="timeline">
        {sets.map((set) => {
          const photos = (set.photos || [])
            .map((photo) => mediaUrl((photo as Media) || null))
            .filter((photo): photo is NonNullable<typeof photo> => Boolean(photo))
          const detailStrip = mediaUrl(
            set.detailStripImage && typeof set.detailStripImage === 'object' ? (set.detailStripImage as Media) : null,
          )
          const sharePath = sharePathForSet({
            id: set.id,
            featuredInLookbook: set.featuredInLookbook,
            receiptShareToken: set.receiptShareToken,
          })
          const charged = formatDisplayMoney(set.priceCents)
          return (
            <article className="timeline-card" key={set.id}>
              {photos.length ? (
                <LookbookPhotos
                  photos={photos}
                  detailStrip={detailStrip}
                  detailStripSlices={parseStripSlices(set.detailStripSlices)}
                  layout={photos.length > 1 ? 'thumbs' : 'single'}
                  share={{
                    title: set.title,
                    path: sharePath,
                    text: `${set.title} by Leisel Rose`,
                    photoUrl: shareImageUrl(photos),
                    stripUrl: detailStrip?.url,
                  }}
                />
              ) : (
                <div className="card-media photo-single">
                  <div className="card-photo" />
                </div>
              )}
              <h2>{set.title}</h2>
              <p className="meta">
                {[formatDate(set.completedAt), set.shape, set.length, set.technique].filter(Boolean).join(' · ')}
              </p>
              {charged ? <p className="meta">{charged}</p> : null}
              <div className="chip-row client-set-actions">
                <ShareButton
                  className="btn btn-primary"
                  title={set.title}
                  text={`${set.title} by Leisel Rose`}
                  path={sharePath}
                  photoUrl={shareImageUrl(photos)}
                  stripUrl={detailStrip?.url}
                />
                {set.receiptShareToken ? (
                  <Link className="btn btn-ghost" href={`/receipt/${set.receiptShareToken}`}>
                    <ActionIcon name="history" />
                    Open receipt
                  </Link>
                ) : null}
              </div>
            </article>
          )
        })}
      </div>
      {view === 'empty' ? (
        <>
          <EmptyState title={emptyTitle} body={emptyBody} />
          {showEmptyLookbookLink ? (
            <div className="hero-actions">
              <Link className="btn btn-primary" href="/lookbook">
                Browse the lookbook
              </Link>
            </div>
          ) : null}
        </>
      ) : null}
    </>
  )
}
