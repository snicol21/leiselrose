'use client'

import type { MouseEvent, PointerEvent } from 'react'
import { CardEditLink } from './CardEditLink'
import { ShareButton } from './ShareButton'

export function CardPhotoActions({
  title,
  sharePath,
  photoUrl,
  editHref,
}: {
  title: string
  sharePath?: string
  photoUrl?: string | null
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
          iconOnly
        />
      ) : null}
      {editHref ? <CardEditLink href={editHref} /> : null}
    </div>
  )
}
