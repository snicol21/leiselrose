'use client'

import type { MouseEvent } from 'react'
import { jumpToLegalSection, type LegalSectionId } from '@/lib/legal-hash'

const JUMPS: Array<{ id: LegalSectionId; label: string }> = [
  { id: 'privacy', label: 'Privacy' },
  { id: 'sms', label: 'SMS Policy' },
  { id: 'terms', label: 'Terms' },
]

function onJumpClick(event: MouseEvent<HTMLAnchorElement>, id: LegalSectionId) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  jumpToLegalSection(id)
}

export function LegalJumpNav() {
  return (
    <nav className="legal-jump" aria-label="Legal sections">
      {JUMPS.map((jump) => (
        <a key={jump.id} href={`#${jump.id}`} onClick={(event) => onJumpClick(event, jump.id)}>
          {jump.label}
        </a>
      ))}
    </nav>
  )
}
