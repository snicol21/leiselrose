import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { isStaff } from './access'
import { getFullName } from './names'
import { getPayloadClient } from './payload'
import type { StudioClientOption } from './receipt-sms'
import {
  canLinkStudioClient,
  canViewStudioClientHistory,
  filterStudioClientUsers,
  studioClientsWhereIncluding,
} from './studio-client-flags'

export type { StudioClientOption }
export {
  canLinkStudioClient,
  canViewStudioClientHistory,
  filterStudioClientUsers,
  isAlsoClient,
  isStudioClientUser,
  parseAdminAlsoClientUpdate,
  parseAlsoClientFlag,
  studioClientPickerLabel,
  studioClientsWhere,
  studioClientsWhereIncluding,
} from './studio-client-flags'

function toStudioClientOption(client: User): StudioClientOption {
  return {
    id: client.id,
    displayName: getFullName(client) || client.displayName,
    phone: client.phone || null,
    smsOptIn: Boolean(client.smsOptIn),
    smsOptedOutAt: client.smsOptedOutAt || null,
    isAdmin: isStaff(client),
  }
}

export async function listStudioClients(opts?: {
  includeIds?: Array<number | null | undefined>
}): Promise<StudioClientOption[]> {
  const payload = await getPayloadClient()
  const clients = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: studioClientsWhereIncluding(opts?.includeIds),
  })
  return filterStudioClientUsers(clients.docs as User[], opts?.includeIds).map(toStudioClientOption)
}

export async function userHasLinkedStudioRecords(payload: Payload, userId: number): Promise<boolean> {
  const [sets, appointments] = await Promise.all([
    payload.count({
      collection: 'nail-sets',
      overrideAccess: true,
      where: { client: { equals: userId } },
    }),
    payload.count({
      collection: 'appointments',
      overrideAccess: true,
      where: { client: { equals: userId } },
    }),
  ])
  return sets.totalDocs > 0 || appointments.totalDocs > 0
}

export async function canOpenStudioClientHistory(payload: Payload, user: User): Promise<boolean> {
  if (canViewStudioClientHistory(user, false)) return true
  if (!isStaff(user)) return false
  return canViewStudioClientHistory(user, await userHasLinkedStudioRecords(payload, user.id))
}

export async function requireLinkableStudioClient(
  payload: Payload,
  clientId: number,
  opts?: { alreadyLinkedId?: number | null },
): Promise<{ user: User } | { error: string }> {
  try {
    const user = (await payload.findByID({
      collection: 'users',
      id: clientId,
      overrideAccess: true,
    })) as User
    if (!canLinkStudioClient(user, opts)) {
      return { error: 'Choose a valid client, or leave the client unassigned.' }
    }
    return { user }
  } catch {
    return { error: 'Choose a valid client, or leave the client unassigned.' }
  }
}
