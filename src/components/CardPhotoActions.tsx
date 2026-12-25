'use client'

import type { MouseEvent, PointerEvent } from 'react'
import { CardEditLink } from './CardEditLink'
import { ShareButton } from './ShareButton'

export function CardPhotoActions({
  title,
  sharePath,
  editHref,
}: {
  title: string
  sharePath?: string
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
          iconOnly
        />
      ) : null}
      {editHref ? <CardEditLink href={editHref} /> : null}
    </div>
  )
}
