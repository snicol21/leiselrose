import type { ReactNode } from 'react'
import Link from 'next/link'
import { SetMedia } from './SetMedia'
import { ShareButton } from './ShareButton'
import styles from './StudioSetUx.module.css'
import { formatStudioSetListMoney } from '@/lib/analytics'
import type { NailSetTag } from '@/lib/constants'
import { isVideoMedia } from '@/lib/media'
import { activeTagItems } from '@/lib/set-tags'

export function StudioSetRow({
  id,
  title,
  photo,
  strip,
  sharePhotoUrl,
  sharePath,
  priceCents,
  tipCents,
  tags = [],
  colorTags = [],
  vibeTags = [],
  children,
}: {
  id: number
  title: string
  photo?: { url: string; alt: string; mimeType?: string | null; filename?: string | null } | null
  strip?: { url: string; alt: string } | null
  sharePhotoUrl?: string | null
  sharePath: string
  priceCents?: number | null
  tipCents?: number | null
  tags?: NailSetTag[]
  colorTags?: string[]
  vibeTags?: string[]
  children: ReactNode
}) {
  const money = formatStudioSetListMoney(priceCents, tipCents)
  const tagItems = activeTagItems({ tags, colorTags, vibeTags })

  return (
    <article className={`panel set-row ${styles.setRow}`}>
      <Link className={styles.hit} href={`/studio/sets/${id}`} aria-label={`Edit ${title}`} />
      <div className={`card-media set-row-media ${styles.media}`}>
        {photo ? (
          <SetMedia media={photo} className="set-row-thumb" alt={photo.alt} compactBadge />
        ) : (
          <div className="set-row-thumb" />
        )}
        {strip ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="set-row-strip" src={strip.url} alt={strip.alt} />
        ) : null}
      </div>
      <div className={`${styles.copy}`}>
        {children}
        {money ? <p className={`meta ${styles.money}`}>{money}</p> : null}
        {tagItems.length ? (
          <ul className={styles.tags} aria-label="Set tags">
            {tagItems.map((item) => (
              <li key={`${item.kind}-${item.value}`} className={styles.tag}>
                {item.swatch ? (
                  <span className={styles.swatch} style={{ background: item.swatch }} aria-hidden="true" />
                ) : null}
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className={`${styles.actions} ${styles.interactive}`}>
        <ShareButton
          className={styles.share}
          title={title}
          text={`${title} by Leisel Rose`}
          path={sharePath}
          photoUrl={sharePhotoUrl ?? (photo && !isVideoMedia(photo) ? photo.url : null)}
          stripUrl={strip?.url}
          iconOnly
        />
        <Link className={styles.editCue} href={`/studio/sets/${id}`}>
          Edit <span aria-hidden="true">›</span>
        </Link>
      </div>
    </article>
  )
}
