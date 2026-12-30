'use client'

import { useState } from 'react'
import { ActionIcon } from './ActionIcon'
import { VenmoQrSheet } from './VenmoQrSheet'

export function VenmoQrButton({
  title,
  amountCents,
}: {
  title: string
  amountCents?: number | null
}) {
  const [open, setOpen] = useState(false)
  const cents = Math.max(0, Math.round(amountCents || 0))
  if (!cents) return null

  return (
    <>
      <button className="btn btn-ghost" type="button" onClick={() => setOpen(true)}>
        <ActionIcon name="qr" />
        Venmo QR
      </button>
      {open ? (
        <VenmoQrSheet open={open} title={title} amountCents={cents} onClose={() => setOpen(false)} />
      ) : null}
    </>
  )
}
