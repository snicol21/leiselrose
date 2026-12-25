import { getPayloadClient } from './payload'

export async function listStudioClients() {
  const payload = await getPayloadClient()
  const clients = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: { role: { equals: 'client' } },
  })
  return clients.docs.map((client) => ({ id: client.id, displayName: client.displayName }))
}
