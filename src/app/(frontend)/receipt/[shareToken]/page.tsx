import { notFound } from 'next/navigation'
import { BackBreadcrumbBar } from '@/components/BackBreadcrumbBar'
import { Logo } from '@/components/Logo'
import { ReceiptActions } from '@/components/ReceiptActions'
import { SetMedia } from '@/components/SetMedia'
import { formatDate, formatDisplayMoney } from '@/lib/analytics'
import { getPublicReceipt } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export const metadata = {
  robots: { index: false, follow: false },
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
      <BackBreadcrumbBar currentLabel={receipt.title} fallbackHref="/" />
      <article className="receipt-card">
        <Logo />
        {receipt.photo ? (
          <SetMedia media={receipt.photo} className="receipt-photo" alt={receipt.photo.alt} display="card" loading="eager" />
        ) : null}
        <p className="kicker" style={{ marginTop: 16 }}>
          Photo-card receipt
        </p>
        <h1>{receipt.title}</h1>
        <p className="meta">
          {[receipt.technique, receipt.shape, receipt.length].filter(Boolean).join(' · ') || 'Finished set'}
        </p>
        <p className="meta">{formatDate(receipt.completedAt)}</p>
        {charged ? (
          <p className="display" style={{ fontSize: '2rem', margin: '12px 0' }}>
            {charged}
          </p>
        ) : null}
        <p>{receipt.aftercareTip}</p>
        <div className="tag-row">
          {[...receipt.colorTags, ...receipt.vibeTags].map((tag) => (
            <span className="tag" key={tag}>
              {tag}
            </span>
          ))}
        </div>
        <ReceiptActions title={receipt.title} />
      </article>
    </div>
  )
}
