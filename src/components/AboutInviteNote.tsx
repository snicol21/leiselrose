'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { ABOUT_INVITE_CTA, ABOUT_INVITE_NOTE } from '@/lib/about-copy'
import { presenceClassName } from '@/lib/surface-transition'
import { usePresence } from './usePresence'

export function AboutInviteNote() {
  const noteId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { mounted, exiting } = usePresence(open)

  useEffect(() => {
    if (!open) return
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="about-invite">
      <button
        className="btn about-invite-btn"
        type="button"
        aria-expanded={open}
        aria-controls={noteId}
        onClick={() => setOpen((current) => !current)}
      >
        {ABOUT_INVITE_CTA}
      </button>
      {mounted ? (
        <div
          id={noteId}
          className={presenceClassName('about-invite-note', open, exiting)}
          role="status"
          aria-live="polite"
          inert={exiting || undefined}
        >
          <p>{ABOUT_INVITE_NOTE}</p>
          <button
            ref={closeRef}
            className="about-invite-close"
            type="button"
            onClick={() => setOpen(false)}
          >
            Close
          </button>
        </div>
      ) : null}
    </div>
  )
}
