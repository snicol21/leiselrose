import { notFound } from 'next/navigation'
import { ClientBudBloom } from '@/components/ClientBudBloom'
import { ClientNailsBoard } from '@/components/ClientNailsBoard'
import { PageHeading } from '@/components/SectionHeading'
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
      <div className="preview-banner" role="status">
        <p>Previewing client view for {getFullName(client)}</p>
      </div>
      <PageHeading
        kicker="Your Leisel Rose sets"
        title={
          <span className="client-name-heading">
            Hi {greetingFirstName(client)}
            <ClientBudBloom clientId={client.id} createdAt={client.createdAt} />
          </span>
        }
        lede={`This is the same history ${getFullName(client)} sees after signing in.`}
      />
      <ClientNailsBoard
        sets={(sets.docs as NailSet[]).map((set) => ({ ...set, notes: null, tipCents: null }))}
        loaded
      />
    </>
  )
}
