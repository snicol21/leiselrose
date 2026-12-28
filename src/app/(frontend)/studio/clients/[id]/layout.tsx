import { notFound } from 'next/navigation'
import { getPayloadClient } from '@/lib/payload'
import { canOpenStudioClientHistory, loadStudioUserById } from '@/lib/studio-clients'

export const dynamic = 'force-dynamic'

export default async function StudioClientLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const payload = await getPayloadClient()
  const client = await loadStudioUserById(payload, id)
  if (!client || !(await canOpenStudioClientHistory(payload, client))) notFound()
  return children
}
