'use client'

import { useEffect, useState } from 'react'
import { BottomSheet } from './BottomSheet'
import styles from './VenmoQr.module.css'
import { formatDisplayMoney } from '@/lib/analytics'
import { VENMO_HANDLE, venmoSetPayUrl } from '@/lib/venmo'

export function VenmoQrSheet({
  open,
  title,
  amountCents,
  onClose,
}: {
  open: boolean
  title: string
  amountCents: number
  onClose: () => void
}) {
  const [qrSrc, setQrSrc] = useState('')
  const [error, setError] = useState('')
  const payUrl = venmoSetPayUrl(title, amountCents)
  const charged = formatDisplayMoney(amountCents)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    void import('qrcode')
      .then((QRCode) =>
        QRCode.toDataURL(payUrl, {
          width: 280,
          margin: 1,
          color: { dark: '#0B0A0C', light: '#FFFFFF' },
        }),
      )
      .then((src) => {
        if (!cancelled) setQrSrc(src)
      })
      .catch(() => {
        if (!cancelled) {
          setQrSrc('')
          setError('Could not make that QR code. Open Venmo instead.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [open, payUrl])

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      kicker="In person"
      title="Venmo QR"
      subtitle={title}
      closeLabel="Close Venmo QR"
    >
      <div className={styles.qrWrap}>
        {charged ? <p className={styles.amount}>{charged}</p> : null}
        <div className={styles.qrFrame}>
          {qrSrc ? (
            // Client-generated data URL, not a remote image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrSrc} alt={`Venmo QR for ${title}`} />
          ) : (
            <p className="meta">{error || 'Making QR code...'}</p>
          )}
        </div>
        <p className={styles.handle}>@{VENMO_HANDLE}</p>
        <p className="meta">Ask the client to scan this code in Venmo.</p>
      </div>

      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="share-sheet-actions">
        <a className="btn btn-ghost" href={payUrl}>
          Open Venmo
        </a>
      </div>
    </BottomSheet>
  )
}
