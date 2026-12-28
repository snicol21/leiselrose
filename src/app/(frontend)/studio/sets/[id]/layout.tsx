import { notFound } from 'next/navigation'
import { getPayloadClient } from '@/lib/payload'

export const dynamic = 'force-dynamic'

export default async function StudioSetLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const payload = await getPayloadClient()
  try {
    await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 0,
    })
  } catch {
    notFound()
  }
  return children
}
