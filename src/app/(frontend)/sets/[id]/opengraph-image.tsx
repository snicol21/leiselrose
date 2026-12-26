import { renderBrandOgImage } from '@/lib/og-card'
import { shareImageUrl } from '@/lib/media'
import { getPublicShareSet } from '@/lib/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = 'Leisel Rose nail set'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams?: Promise<{ share?: string }>
}) {
  const { id } = await params
  const share = searchParams ? (await searchParams).share : undefined
  const set = await getPublicShareSet(id, share)
  if (!set) return renderBrandOgImage()
  return renderBrandOgImage({
    title: set.title,
    photoUrl: shareImageUrl(set.photos),
    stripUrl: set.detailStrip?.url,
  })
}
