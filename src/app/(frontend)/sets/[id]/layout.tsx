import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPublicShareSet } from '@/lib/queries'
import { SHARE_SEARCH_HEADER, shareTokenFromSearchHeader } from '@/lib/share-search'

export const dynamic = 'force-dynamic'

export default async function ShareSetLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const share = shareTokenFromSearchHeader((await headers()).get(SHARE_SEARCH_HEADER))
  const set = await getPublicShareSet(id, share)
  if (!set) notFound()
  return children
}
