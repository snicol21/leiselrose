import { notFound } from 'next/navigation'
import { BackBreadcrumbBar } from '@/components/BackBreadcrumbBar'
import { ClientNailsBoard } from '@/components/ClientNailsBoard'
import { getPayloadClient } from '@/lib/payload'
import { getFullName, greetingFirstName } from '@/lib/names'
import { canOpenStudioClientHistory } from '@/lib/studio-clients'
import type { NailSet } from '@/payload-types'

export const dynamic = 'force-dynamic'

export default async function PreviewClientPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const payload = await getPayloadClient()

  let client
  try {
    client = await payload.findByID({
      collection: 'users',
      id,
      overrideAccess: true,
    })
  } catch {
    notFound()
  }
  if (!(await canOpenStudioClientHistory(payload, client))) notFound()

  const sets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 1,
    limit: 100,
    sort: '-completedAt',
    where: { client: { equals: client.id } },
  })

  return (
    <>
      <BackBreadcrumbBar currentLabel={getFullName(client)} fallbackHref={`/studio/clients/${client.id}`} />
      <div className="preview-banner" role="status">
        <p>Previewing client view for {getFullName(client)}</p>
      </div>
      <p className="kicker">Your Leisel Rose sets</p>
      <h1 className="page-title">Hi {greetingFirstName(client)}</h1>
      <p className="lede">This is the same history {getFullName(client)} sees after signing in.</p>
      <ClientNailsBoard
        sets={(sets.docs as NailSet[]).map((set) => ({ ...set, notes: null, tipCents: null }))}
        loaded
      />
    </>
  )
}
