import type { ReactNode } from 'react'
import Link from 'next/link'
import { CardPhotoActions } from './CardPhotoActions'
import styles from './StudioSetUx.module.css'

export function StudioSetRow({
  id,
  title,
  photo,
  strip,
  sharePath,
  children,
  footer,
}: {
  id: number
  title: string
  photo?: { url: string; alt: string } | null
  strip?: { url: string; alt: string } | null
  sharePath: string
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
        <div className={styles.interactive}>
          <CardPhotoActions title={title} sharePath={sharePath} editHref={`/studio/sets/${id}`} />
        </div>
        {strip ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="set-row-strip" src={strip.url} alt={strip.alt} />
        ) : null}
      </div>
      <div className={styles.body}>
        {children}
        <p className={styles.editCue}>
          Edit <span aria-hidden="true">›</span>
        </p>
        {footer ? <div className={styles.interactive}>{footer}</div> : null}
      </div>
    </article>
  )
}
