'use client'

import { useState } from 'react'
import { VenmoTipSheet } from './VenmoTipSheet'

export function ReceiptVenmoPay({
  title,
  amountCents,
}: {
  title: string
  amountCents?: number | null
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>
        Pay with Venmo
      </button>
      {open ? (
        <VenmoTipSheet
          open={open}
          title={title}
          amountCents={amountCents}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}
