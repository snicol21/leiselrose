import { LogSetForm } from '@/components/LogSetForm'
import { getPayloadClient } from '@/lib/payload'

export default async function NewSetPage() {
  const payload = await getPayloadClient()
  const clients = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: { role: { equals: 'client' } },
  })

  return (
    <>
      <h1 className="page-title">Log a finished set</h1>
      <p className="lede">
        Log a paid visit even without a photo or client yet. Lookbook only shows featured sets that have at least one photo.
      </p>
      <div className="panel">
        <LogSetForm clients={clients.docs.map((client) => ({ id: client.id, displayName: client.displayName }))} />
      </div>
    </>
  )
}
