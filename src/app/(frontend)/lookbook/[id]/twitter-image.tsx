import { renderBrandOgImage } from '@/lib/og-card'
import { shareImageUrl } from '@/lib/media'
import { getPublicLookbookSet } from '@/lib/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = 'Leisel Rose lookbook set'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const set = await getPublicLookbookSet(id)
  if (!set) return renderBrandOgImage({ title: 'Finished sets from the Leisel Rose lookbook' })
  return renderBrandOgImage({
    title: set.title,
    photoUrl: shareImageUrl(set.photos),
    stripUrl: set.detailStrip?.url,
  })
}
