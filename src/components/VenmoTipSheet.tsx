'use client'

import { useId, useMemo, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import styles from './VenmoTip.module.css'
import { formatDisplayMoney, formatMoney } from '@/lib/analytics'
import {
  VENMO_TIP_PERCENTS,
  dollarsInputToCents,
  percentTipCents,
  venmoPriceCents,
  venmoReceiptCheckout,
  type VenmoTipPercent,
} from '@/lib/venmo'

type TipChoice = 'none' | VenmoTipPercent | 'custom'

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
  const customId = useId()
  const priceCents = venmoPriceCents(amountCents)
  const [choice, setChoice] = useState<TipChoice>('none')
  const [customDollars, setCustomDollars] = useState('')

  const tipCents = useMemo(() => {
    if (!priceCents || choice === 'custom') return dollarsInputToCents(customDollars)
    if (choice === 'none') return 0
    return percentTipCents(priceCents, choice)
  }, [choice, customDollars, priceCents])

  const checkout = venmoReceiptCheckout({ title, priceCents, tipCents })
  const totalCents = checkout.amountCents
  const payUrl = checkout.url
  const showPercents = priceCents > 0

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      kicker="Venmo"
      title={showPercents ? 'Add a tip' : 'Pay with Venmo'}
      subtitle={title}
      closeLabel="Close tip options"
    >
      <div className={styles.stack}>
        <p className="meta">
          {showPercents
            ? 'A tip is optional. No tip is already selected.'
            : 'Add an amount if you want, or continue with a blank payment.'}
        </p>

        {showPercents ? (
          <div className={styles.priceRow}>
            <p className="meta">Set price</p>
            <p>{moneyLabel(priceCents)}</p>
          </div>
        ) : null}

        {showPercents ? (
          <div className={styles.chips} role="group" aria-label="Tip options">
            <button
              className={`chip${choice === 'none' ? ' is-active' : ''}`}
              type="button"
              aria-pressed={choice === 'none'}
              onClick={() => setChoice('none')}
            >
              No tip
            </button>
            {VENMO_TIP_PERCENTS.map((percent) => (
              <button
                key={percent}
                className={`chip${choice === percent ? ' is-active' : ''}`}
                type="button"
                aria-pressed={choice === percent}
                onClick={() => setChoice(percent)}
              >
                {percent}%
              </button>
            ))}
            <button
              className={`chip${choice === 'custom' ? ' is-active' : ''}`}
              type="button"
              aria-pressed={choice === 'custom'}
              onClick={() => setChoice('custom')}
            >
              Custom
            </button>
          </div>
        ) : null}

        {!showPercents || choice === 'custom' ? (
          <div className="field">
            <label htmlFor={customId}>{showPercents ? 'Custom tip ($)' : 'Amount ($)'}</label>
            <input
              id={customId}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              placeholder="0.00"
              value={customDollars}
              onChange={(event) => {
                setCustomDollars(event.target.value)
                if (showPercents) setChoice('custom')
              }}
            />
          </div>
        ) : null}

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
