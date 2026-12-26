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

  const record = toStudioSetRecord(set)
  const clients = await listStudioClients({ includeIds: [record.clientId] })
  const allSets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1000,
    depth: 1,
    sort: '-completedAt',
  })
  const mergeSets = allSets.docs.map((doc) => toStudioSetRecord(doc as NailSet))
  const editorKey = [
    record.id,
    record.title,
    record.clientId ?? 'none',
    record.priceCents,
    record.tipCents,
    record.completedAt,
    record.photos.map((photo) => photo.id).join('-'),
    record.tags.join('-'),
  ].join(':')

  return (
    <>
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
      <EditSetForm key={editorKey} set={record} clients={clients} mergeSets={mergeSets} />
    </>
  )
}
