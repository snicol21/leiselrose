import type { ReactNode } from 'react'
import Link from 'next/link'
import { ShareButton } from './ShareButton'
import styles from './StudioSetUx.module.css'
import { formatStudioSetMoney } from '@/lib/analytics'

export function StudioSetRow({
  id,
  title,
  photo,
  strip,
  sharePath,
  priceCents,
  tipCents,
  children,
  footer,
}: {
  id: number
  title: string
  photo?: { url: string; alt: string } | null
  strip?: { url: string; alt: string } | null
  sharePath: string
  priceCents?: number
  tipCents?: number
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <article className={`panel set-row ${styles.setRow}`}>
      <Link className={styles.hit} href={`/studio/sets/${id}`} aria-label={`Edit ${title}`} />
      <div className={`card-media set-row-media ${styles.media}`}>
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="set-row-thumb" src={photo.url} alt={photo.alt} />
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
        {priceCents != null || tipCents != null ? (
          <p className="meta">{formatStudioSetMoney(priceCents, tipCents)}</p>
        ) : null}
      </div>
      {footer ? <div className={`${styles.footer} ${styles.interactive}`}>{footer}</div> : null}
      <div className={`${styles.actions} ${styles.interactive}`}>
        <ShareButton
          className="btn btn-ghost set-row-share"
          title={title}
          text={`${title} by Leisel Rose`}
          path={sharePath}
          photoUrl={photo?.url}
          stripUrl={strip?.url}
        />
        <Link className={styles.editCue} href={`/studio/sets/${id}`}>
          Edit <span aria-hidden="true">›</span>
        </Link>
      </div>
    </article>
  )
}
