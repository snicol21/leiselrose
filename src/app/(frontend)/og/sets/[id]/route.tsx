import { firstImageMedia } from '@/lib/media'
import { renderOgCard } from '@/lib/og-card'
import { ogStillPhotoUrl } from '@/lib/og-share'
import { getPublicShareSet } from '@/lib/queries'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const share = new URL(request.url).searchParams.get('share') || undefined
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
