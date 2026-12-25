import { getPayloadClient } from './payload'
import type { StudioClientOption } from './receipt-sms'

export type { StudioClientOption }

export async function listStudioClients(): Promise<StudioClientOption[]> {
  const payload = await getPayloadClient()
  const clients = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: { role: { equals: 'client' } },
  })
  return clients.docs.map((client) => ({
    id: client.id,
    displayName: client.displayName,
    phone: client.phone || null,
    smsOptIn: Boolean(client.smsOptIn),
    smsOptedOutAt: client.smsOptedOutAt || null,
  }))
}
