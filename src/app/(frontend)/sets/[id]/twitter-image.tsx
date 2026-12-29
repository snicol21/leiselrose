import { firstImageMedia } from '@/lib/media'
import { renderOgCard } from '@/lib/og-card'
import { ogStillPhotoUrl } from '@/lib/og-share'
import { getPublicShareSet } from '@/lib/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = 'Leisel Rose nail set'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function TwitterImage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams?: Promise<{ share?: string }>
}) {
  const { id } = await params
  const share = searchParams ? (await searchParams).share : undefined
  const set = await getPublicShareSet(id, share)
  if (!set) {
    return renderOgCard({
      kind: 'lookbook',
      title: 'Leisel Rose nail set',
    })
  }
  return renderOgCard({
    kind: 'lookbook',
    title: set.title,
    subtitle: 'Finished set',
    photoUrl: ogStillPhotoUrl(firstImageMedia(set.photos)),
  })
}
