import { ClientsManager } from '@/components/ClientsManager'
import { getPayloadClient } from '@/lib/payload'
import { visibleEmail } from '@/lib/phone'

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
      <h1 className="page-title">Clients & invites</h1>
      <p className="lede">Search by name, phone, or email. Add a client when you are ready to send an invite.</p>
      <ClientsManager
        clients={result.docs.map((client) => ({
          id: client.id,
          displayName: client.displayName,
          email: visibleEmail(client.email),
          phone: client.phone,
          smsOptIn: client.smsOptIn,
          inviteAcceptedAt: client.inviteAcceptedAt,
          accountEnabled: client.accountEnabled,
          welcomeSentAt: client.welcomeSentAt,
          firstSignedInAt: client.firstSignedInAt,
          lastLoginAt: client.lastLoginAt,
        }))}
      />
    </>
  )
}
