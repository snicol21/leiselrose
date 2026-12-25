import Link from 'next/link'
import { ActionIcon } from './ActionIcon'
import { CardPhotoActions } from './CardPhotoActions'
import { EmptyState } from './EmptyState'
import { LookbookPhotos } from './LookbookPhotos'
import { ShareButton } from './ShareButton'
import { formatDate, formatDuration, formatMoney } from '@/lib/analytics'
import { mediaUrl } from '@/lib/privacy'
import { sharePathForSet } from '@/lib/share'
import type { Media, NailSet } from '@/payload-types'

export function ClientNailsBoard({
  sets,
  emptyTitle = 'No sets yet',
  emptyBody = 'After your appointment, finished sets and photo-card receipts will appear here.',
  showEmptyLookbookLink = true,
}: {
  sets: NailSet[]
  emptyTitle?: string
  emptyBody?: string
  showEmptyLookbookLink?: boolean
}) {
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
          return (
            <article className="timeline-card" key={set.id}>
              {photos.length ? (
                <LookbookPhotos
                  photos={photos}
                  detailStrip={detailStrip}
                  layout={photos.length > 1 ? 'thumbs' : 'single'}
                  share={{
                    title: set.title,
                    path: sharePath,
                    text: `${set.title} by Leisel Rose`,
                    photoUrl: photos[0]?.url,
                    stripUrl: detailStrip?.url,
                  }}
                  actions={
                    <CardPhotoActions
                      title={set.title}
                      sharePath={sharePath}
                      photoUrl={photos[0]?.url}
                      stripUrl={detailStrip?.url}
                    />
                  }
                />
              ) : (
                <div className="card-media photo-single">
                  <div className="card-photo" />
                  <CardPhotoActions title={set.title} sharePath={sharePath} />
                </div>
              )}
              <h3>{set.title}</h3>
              <p className="meta">
                {[formatDate(set.completedAt), set.shape, set.length, set.technique].filter(Boolean).join(' · ')}
              </p>
              <p className="meta">
                {[set.durationMinutes ? formatDuration(set.durationMinutes) : '', formatMoney(set.priceCents || 0)]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {set.notes ? <p>{set.notes}</p> : null}
              <div className="chip-row client-set-actions">
                <ShareButton
                  className="btn btn-primary"
                  title={set.title}
                  text={`${set.title} by Leisel Rose`}
                  path={sharePath}
                  photoUrl={photos[0]?.url}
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
      {!sets.length ? (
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
