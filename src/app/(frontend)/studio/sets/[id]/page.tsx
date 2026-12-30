import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { EditSetForm } from '@/components/EditSetForm'
import { SendReceiptButton } from '@/components/SendReceiptButton'
import { StudioHeartSummary } from '@/components/StudioHeartSummary'
import { VenmoQrButton } from '@/components/VenmoQrButton'
import { getPayloadClient } from '@/lib/payload'
import { getSetHeartSummary } from '@/lib/set-reaction-store'
import { listStudioClients } from '@/lib/studio-clients'
import { loadStudioReceiptSmsState } from '@/lib/studio-receipt-sms'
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
  const [clients, heartSummary, receiptSms] = await Promise.all([
    listStudioClients({ includeIds: [record.clientId] }),
    getSetHeartSummary(record.id),
    loadStudioReceiptSmsState(payload, set),
  ])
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
      <div className="studio-set-actions">
        <SendReceiptButton setId={record.id} state={receiptSms} />
        {record.clientId || record.priceCents > 0 ? (
          <div className="studio-set-actions-row">
            {record.clientId ? (
              <Link className="btn btn-ghost" href={`/studio/clients/${record.clientId}`}>
                <ActionIcon name="history" />
                Client history
              </Link>
            ) : null}
            <VenmoQrButton title={record.title} amountCents={record.priceCents} />
          </div>
        ) : null}
      </div>
      <EditSetForm key={editorKey} set={record} clients={clients} />
      <StudioHeartSummary summary={heartSummary} />
    </>
  )
}
