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
      className="card-edit"
      href={href}
      onClick={stopCardGestures}
      onPointerDown={stopCardGestures}
    >
      <ActionIcon name="edit" />
      Edit
    </Link>
  )
}
