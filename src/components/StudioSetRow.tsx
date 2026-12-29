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
  sharePhotoUrl,
  sharePath,
  priceCents,
  tipCents,
  tags = [],
  colorTags = [],
  vibeTags = [],
  headingLevel = 2,
  heartCount = 0,
  lookbookControl,
  children,
}: {
  id: number
  title: string
  photo?: {
    url: string
    alt: string
    mimeType?: string | null
    filename?: string | null
    cardUrl?: string | null
    thumbUrl?: string | null
    focalX?: number | null
    focalY?: number | null
    focalZoom?: number | null
    blurDataURL?: string | null
    dominantColor?: string | null
  } | null
  sharePhotoUrl?: string | null
  sharePath: string
  priceCents?: number | null
  tipCents?: number | null
  tags?: NailSetTag[]
  colorTags?: string[]
  vibeTags?: string[]
  headingLevel?: 2 | 3
  heartCount?: number
  lookbookControl?: ReactNode
  children?: ReactNode
}) {
  const money = formatStudioSetListMoney(priceCents, tipCents)
  const tagItems = activeTagItems({ tags, colorTags, vibeTags })
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  const href = `/studio/sets/${id}`

  return (
    <article className={`panel set-row ${styles.setRow}`}>
      <div className={`card-media set-row-media ${styles.media}`}>
        {photo ? (
          <SetMedia
            media={photo}
            className="set-row-thumb"
            alt={photo.alt}
            compactBadge
            display="thumb"
            playback="auto"
            loading="lazy"
          />
        ) : (
          <div className="set-row-thumb" />
        )}
      </div>
      <div className={`${styles.copy}`}>
        <Heading>
          <Link className={styles.cardLink} href={href}>
            {title}
          </Link>
        </Heading>
        {children}
        {lookbookControl ? <div className={styles.lookbookControl}>{lookbookControl}</div> : null}
        {heartCount >= 1 ? (
          <p className="studio-heart-pill">
            {heartCount === 1 ? '1 heart' : `${heartCount} hearts`}
          </p>
        ) : null}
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
          iconOnly
        />
        <Link className={styles.actionsHit} href={href} tabIndex={-1} aria-hidden="true" />
        <Link className={styles.editCue} href={href}>
          Edit <span aria-hidden="true">›</span>
        </Link>
      </div>
    </article>
  )
}
