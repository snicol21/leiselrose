'use client'

import Link from 'next/link'
import type { MouseEvent } from 'react'
import { ActionIcon } from './ActionIcon'

export function CardEditLink({ href }: { href: string }) {
  function stopCardGestures(event: MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation()
  }

  return (
    <Link
      className="card-action card-edit"
      href={href}
      aria-label="Edit set"
      title="Edit set"
      onClick={stopCardGestures}
      onPointerDown={stopCardGestures}
    >
      <ActionIcon name="edit" />
      <span className="sr-only">Edit set</span>
    </Link>
  )
}
