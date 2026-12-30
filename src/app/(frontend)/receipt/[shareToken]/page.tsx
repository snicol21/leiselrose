import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Logo } from '@/components/Logo'
import { ReceiptActions } from '@/components/ReceiptActions'
import { ReceiptThankYou } from '@/components/ReceiptThankYou'
import { RoseVineDivider } from '@/components/RoseVineDivider'
import { ReceiptVenmoPay } from '@/components/ReceiptVenmoPay'
import { SetMedia } from '@/components/SetMedia'
import { formatDate, formatDisplayMoney } from '@/lib/analytics'
import { formatTagDisplayLabel, nailTechniqueLabel } from '@/lib/constants'
import { receiptPreviewMetadata } from '@/lib/og-share'
import { getPublicReceipt } from '@/lib/queries'
import { VENMO_HANDLE } from '@/lib/venmo'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ shareToken: string }>
}): Promise<Metadata> {
  const { shareToken } = await params
  const receipt = await getPublicReceipt(shareToken)
  return receiptPreviewMetadata(shareToken, receipt?.title)
}

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ shareToken: string }>
}) {
  const { shareToken } = await params
  const receipt = await getPublicReceipt(shareToken)
  if (!receipt) notFound()
  const charged = formatDisplayMoney(receipt.priceCents)

  return (
    <div className="receipt-wrap">
      <article className="receipt-card">
        <Logo />
        {receipt.photo ? (
          <SetMedia media={receipt.photo} className="receipt-photo" alt={receipt.photo.alt} display="card" loading="eager" />
        ) : null}
        <p className="kicker" style={{ marginTop: 16 }}>
          Photo-card receipt
        </p>
        <h1>{receipt.title}</h1>
        <RoseVineDivider />
        <p className="meta">
          {[nailTechniqueLabel(receipt.technique), receipt.shape, receipt.length].filter(Boolean).join(' · ') || 'Finished set'}
        </p>
        <p className="meta">{formatDate(receipt.completedAt)}</p>
        {charged ? (
          <p className="display" style={{ fontSize: '2rem', margin: '12px 0' }}>
            {charged}
          </p>
        ) : null}
        <p>{receipt.aftercareTip}</p>
        <div className="tag-row">
          {[...receipt.colorTags, ...receipt.vibeTags].map((tag, index) => (
            <span className="tag" key={`${tag}-${index}`}>
              {formatTagDisplayLabel(tag)}
            </span>
          ))}
        </div>
        <div className="receipt-actions">
          <ReceiptVenmoPay title={receipt.title} amountCents={receipt.priceCents} />
          <ReceiptActions title={receipt.title} />
        </div>
        <p className="meta">@{VENMO_HANDLE}</p>
        <ReceiptThankYou />
      </article>
    </div>
  )
}
