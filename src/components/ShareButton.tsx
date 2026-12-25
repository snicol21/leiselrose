'use client'

import { useState } from 'react'
import { ActionIcon } from './ActionIcon'
import { ShareNailsSheet } from './ShareNailsSheet'

export function ShareButton({
  title,
  text,
  path,
  photoUrl,
  stripUrl,
  className = 'btn btn-ghost',
  iconOnly = false,
}: {
  title: string
  text?: string
  path: string
  photoUrl?: string | null
  stripUrl?: string | null
  className?: string
  iconOnly?: boolean
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        className={className}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={iconOnly ? 'Share set' : undefined}
        title={iconOnly ? 'Share set' : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <ActionIcon name="share" />
        {iconOnly ? <span className="sr-only">Share</span> : 'Share'}
      </button>
      <ShareNailsSheet
        open={open}
        payload={{ title, text, path, photoUrl, stripUrl }}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
