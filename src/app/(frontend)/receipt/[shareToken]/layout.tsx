import { notFound } from 'next/navigation'
import { isPreviewImageRequest } from '@/lib/preview-request'
import { getPublicReceipt } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export default async function ReceiptLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ shareToken: string }>
}) {
  const { shareToken } = await params
  const receipt = await getPublicReceipt(shareToken)
  if (!receipt && !(await isPreviewImageRequest())) notFound()
  return children
}
