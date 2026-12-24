import { ClientsManager } from '@/components/ClientsManager'
import { getPayloadClient } from '@/lib/payload'

export default async function StudioClientsPage() {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: { role: { equals: 'client' } },
  })

  return (
    <>
      <h1>Clients & invites</h1>
      <p className="lede">Add a client, then copy or text a single-use invite. There is no public signup.</p>
      <ClientsManager
        clients={result.docs.map((client) => ({
          id: client.id,
          displayName: client.displayName,
          email: client.email,
          phone: client.phone,
          smsOptIn: client.smsOptIn,
          inviteAcceptedAt: client.inviteAcceptedAt,
        }))}
      />
    </>
  )
}
