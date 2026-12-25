'use client'

import type { MouseEvent, PointerEvent } from 'react'
import { CardEditLink } from './CardEditLink'
import { ShareButton } from './ShareButton'

export function CardPhotoActions({
  title,
  sharePath,
  photoUrl,
  stripUrl,
  editHref,
}: {
  title: string
  sharePath?: string
  photoUrl?: string | null
  stripUrl?: string | null
  editHref?: string
}) {
  if (!sharePath && !editHref) return null

  function stopCardGestures(event: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement>) {
    event.stopPropagation()
  }

  return (
    <div
      className="card-photo-actions"
      onClick={stopCardGestures}
      onPointerDown={stopCardGestures}
    >
      {sharePath ? (
        <ShareButton
          className="card-action"
          title={title}
          text={`${title} by Leisel Rose`}
          path={sharePath}
          photoUrl={photoUrl}
          stripUrl={stripUrl}
          iconOnly
        />
      ) : null}
      {editHref ? <CardEditLink href={editHref} /> : null}
    </div>
  )
}
