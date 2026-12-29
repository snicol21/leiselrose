import { renderOgCard } from '@/lib/og-card'
import { ogStillPhotoUrl, receiptCardHeadline } from '@/lib/og-share'
import { getPublicReceipt } from '@/lib/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = 'Leisel Rose receipt'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function TwitterImage({ params }: { params: Promise<{ shareToken: string }> }) {
  const { shareToken } = await params
  const receipt = await getPublicReceipt(shareToken)
  if (!receipt) {
    return renderOgCard({
      kind: 'receipt',
      title: 'Your new set',
      subtitle: 'Photos and receipt',
    })
  }
  return renderOgCard({
    kind: 'receipt',
    title: receiptCardHeadline(receipt.title),
    subtitle: 'Photos and receipt',
    photoUrl: ogStillPhotoUrl(receipt.photo),
  })
}
