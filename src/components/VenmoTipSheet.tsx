'use client'

import { useId, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import styles from './VenmoTip.module.css'
import { formatDisplayMoney, formatMoney } from '@/lib/analytics'
import {
  dollarsInputToCents,
  isTipDollarDraft,
  venmoPriceCents,
  venmoReceiptCheckout,
} from '@/lib/venmo'

function moneyLabel(cents: number): string {
  return formatDisplayMoney(cents) || formatMoney(0)
}

export function VenmoTipSheet({
  open,
  title,
  amountCents,
  onClose,
}: {
  open: boolean
  title: string
  amountCents?: number | null
  onClose: () => void
}) {
  const tipId = useId()
  const priceCents = venmoPriceCents(amountCents)
  const [tipDollars, setTipDollars] = useState('')
  const tipCents = dollarsInputToCents(tipDollars)
  const checkout = venmoReceiptCheckout({ title, priceCents, tipCents })
  const totalCents = checkout.amountCents
  const payUrl = checkout.url
  const hasPrice = priceCents > 0

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      kicker="Venmo"
      title={hasPrice ? 'Add a tip' : 'Pay with Venmo'}
      subtitle={title}
      closeLabel="Close tip options"
    >
      <div className={styles.stack}>
        <p className="meta">
          {hasPrice
            ? 'Leave the field blank to pay the set price only.'
            : 'Add a tip if you want, or continue with a blank payment.'}
        </p>

        {hasPrice ? (
          <div className={styles.priceRow}>
            <p className="meta">Set price</p>
            <p>{moneyLabel(priceCents)}</p>
          </div>
        ) : null}

        <div className="field">
          <label htmlFor={tipId}>Add a tip</label>
          <div className={styles.tipInputWrap}>
            <span className={styles.tipPrefix} aria-hidden="true">$</span>
            <input
              id={tipId}
              className={styles.tipInput}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="e.g. $10"
              value={tipDollars}
              onChange={(event) => {
                const next = event.target.value
                if (isTipDollarDraft(next)) setTipDollars(next)
              }}
            />
          </div>
        </div>

        <div className={styles.totalRow}>
          <p className="meta">Total</p>
          <p className={styles.totalValue}>{moneyLabel(totalCents)}</p>
        </div>
      </div>

      <div className="share-sheet-actions">
        <a className="btn btn-primary" href={payUrl}>
          Continue to Venmo
        </a>
      </div>
    </BottomSheet>
  )
}
