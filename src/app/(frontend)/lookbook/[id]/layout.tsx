import { notFound } from 'next/navigation'
import { getPublicLookbookSet } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export default async function LookbookDetailLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const set = await getPublicLookbookSet(id)
  if (!set) notFound()
  return children
}
