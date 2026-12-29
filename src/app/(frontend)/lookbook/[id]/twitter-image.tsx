import { firstImageMedia } from '@/lib/media'
import { renderOgCard } from '@/lib/og-card'
import { LOOKBOOK_OG_FALLBACK_TITLE, ogStillPhotoUrl } from '@/lib/og-share'
import { getPublicLookbookSet } from '@/lib/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = 'Leisel Rose lookbook set'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function TwitterImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const set = await getPublicLookbookSet(id)
  if (!set) {
    return renderOgCard({
      kind: 'lookbook',
      title: LOOKBOOK_OG_FALLBACK_TITLE,
    })
  }
  return renderOgCard({
    kind: 'lookbook',
    title: set.title,
    subtitle: 'Finished set',
    photoUrl: ogStillPhotoUrl(firstImageMedia(set.photos)),
  })
}
