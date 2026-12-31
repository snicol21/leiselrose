import { CardPhotoActions } from './CardPhotoActions'
import { LookbookPhotos } from './LookbookPhotos'
import { StudioLookbookToggle } from './StudioLookbookToggle'
import { VenmoQrButton } from './VenmoQrButton'
import styles from './StudioClientSetCard.module.css'
import { formatDate, formatStudioSetMoney } from '@/lib/analytics'
import { lookbookSetTagLabels } from '@/lib/card-tags'
import { nailTechniqueLabel } from '@/lib/constants'
import { sharePathForSet } from '@/lib/share'
import type { StudioSetRecord } from '@/lib/studio-sets'

export function StudioClientSetCard({ set }: { set: StudioSetRecord }) {
  const money = formatStudioSetMoney(set.priceCents, set.tipCents)
  const sharePath = sharePathForSet({
    id: set.id,
    featuredInLookbook: set.featuredInLookbook,
    receiptShareToken: set.receiptShareToken,
  })
  const tags = lookbookSetTagLabels(set)
  const meta = [formatDate(set.completedAt), set.shape, set.length, nailTechniqueLabel(set.technique)]
    .filter(Boolean)
    .join(' · ')

  return (
    <article className={`timeline-card ${styles.card}`}>
      {set.photos.length ? (
        <LookbookPhotos
          photos={set.photos}
          layout="thumbs"
          share={{
            title: set.title,
            path: sharePath,
          }}
          actions={
            <CardPhotoActions title={set.title} sharePath={sharePath} editHref={`/studio/sets/${set.id}`} />
          }
        />
      ) : (
        <div className="card-media photo-single">
          <div className="card-photo" />
          <CardPhotoActions title={set.title} sharePath={sharePath} editHref={`/studio/sets/${set.id}`} />
        </div>
      )}
      <div className={styles.body}>
        <h3>{set.title}</h3>
        <p className="meta">{meta}</p>
        {money ? <p className="meta">{money}</p> : null}
        {set.notes ? <p className={styles.notes}>{set.notes}</p> : null}
        <div className={styles.actions}>
          <VenmoQrButton title={set.title} amountCents={set.priceCents} />
          <StudioLookbookToggle
            setId={set.id}
            featuredInLookbook={set.featuredInLookbook}
            photoCount={set.photos.length}
          />
        </div>
        {tags.length ? (
          <div className="tag-row">
            {tags.map((tag, index) => (
              <span className="tag" key={`${tag}-${index}`}>
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  )
}
