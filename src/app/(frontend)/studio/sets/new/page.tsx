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
      <p className="lede">Upload photos, timing, and price. You can feature the set in the public lookbook.</p>
      <div className="panel">
        <LogSetForm clients={clients.docs.map((client) => ({ id: client.id, displayName: client.displayName }))} />
      </div>
    </>
  )
}
