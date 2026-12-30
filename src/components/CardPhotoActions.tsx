'use client'

import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react'
import { CardEditLink } from './CardEditLink'
import { HeartButton } from './HeartButton'
import { ShareButton } from './ShareButton'

export function CardPhotoActions({
  title,
  sharePath,
  photoUrl,
  editHref,
  setId,
  hearted,
  heartCount,
  onHeartChange,
}: {
  title: string
  sharePath?: string
  photoUrl?: string | null
  editHref?: string
  setId?: string | number
  hearted?: boolean
  heartCount?: number
  onHeartChange?: (next: { hearted: boolean; count: number }) => void
}) {
  if (!sharePath && !editHref && setId == null) return null

  function stopCardGestures(
    event: MouseEvent<HTMLDivElement> | PointerEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>,
  ) {
    event.stopPropagation()
  }

  return (
    <div
      className="card-photo-actions"
      role="presentation"
      onClick={stopCardGestures}
      onKeyDown={stopCardGestures}
      onPointerDown={stopCardGestures}
    >
      {setId != null ? (
        <HeartButton
          className="card-action"
          setId={setId}
          title={title}
          hearted={Boolean(hearted)}
          count={heartCount || 0}
          onChange={onHeartChange}
        />
      ) : null}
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
