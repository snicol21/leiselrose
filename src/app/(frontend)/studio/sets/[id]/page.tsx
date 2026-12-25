import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { EditSetForm } from '@/components/EditSetForm'
import { getPayloadClient } from '@/lib/payload'
import { listStudioClients } from '@/lib/studio-clients'
import { toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export default async function EditSetPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const payload = await getPayloadClient()
  let set: NailSet
  try {
    set = (await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })) as NailSet
  } catch {
    notFound()
  }

  const clients = await listStudioClients()
  const record = toStudioSetRecord(set)

  return (
    <>
      <p className="kicker">Studio set</p>
      <h1 className="page-title">Edit {record.title}</h1>
      <p className="lede">Update the visit, photos, Lookbook visibility, and payment. Changes save to the live studio.</p>
      <div className="hero-actions">
        <Link className="btn btn-ghost" href="/studio/sets">
          <ActionIcon name="back" />
          Back to sets
        </Link>
        {record.clientId ? (
          <Link className="btn btn-ghost" href={`/studio/clients/${record.clientId}`}>
            <ActionIcon name="history" />
            Client history
          </Link>
        ) : null}
      </div>
      <EditSetForm set={record} clients={clients} />
    </>
  )
}
