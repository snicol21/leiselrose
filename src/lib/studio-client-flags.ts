import type { Where } from 'payload'
import { isStaff } from './access'
import { getFullName, type NamedPerson } from './names'

export type StudioClientUser = {
  id: number
  role?: unknown
  alsoClient?: boolean | null
}

export function isAlsoClient(value: unknown): boolean {
  return value === true
}

export function isStudioClientUser(user: StudioClientUser | null | undefined): boolean {
  if (!user) return false
  if (user.role === 'client') return true
  return isStaff(user) && isAlsoClient(user.alsoClient)
}

export function canLinkStudioClient(
  user: StudioClientUser | null | undefined,
  opts?: { alreadyLinkedId?: number | null },
): boolean {
  if (!user) return false
  if (isStudioClientUser(user)) return true
  return Boolean(
    opts?.alreadyLinkedId != null &&
      opts.alreadyLinkedId === user.id &&
      (user.role === 'client' || isStaff(user)),
  )
}

export function canViewStudioClientHistory(
  user: StudioClientUser | null | undefined,
  hasLinkedRecords = false,
): boolean {
  if (!user) return false
  if (user.role === 'client') return true
  if (!isStaff(user)) return false
  return isAlsoClient(user.alsoClient) || hasLinkedRecords
}

export function studioClientsWhere(): Where {
  return {
    or: [
      { role: { equals: 'client' } },
      {
        and: [{ role: { in: ['admin', 'co_admin'] } }, { alsoClient: { equals: true } }],
      },
    ],
  }
}

export function studioClientsWhereIncluding(ids: Array<number | null | undefined> = []): Where {
  const includeIds = [...new Set(ids.filter((id): id is number => typeof id === 'number' && Number.isFinite(id)))]
  if (!includeIds.length) return studioClientsWhere()
  return {
    or: [studioClientsWhere(), { id: { in: includeIds } }],
  }
}

export function filterStudioClientUsers<T extends StudioClientUser>(
  users: T[],
  includeIds: Array<number | null | undefined> = [],
): T[] {
  const extra = new Set(includeIds.filter((id): id is number => typeof id === 'number' && Number.isFinite(id)))
  return users.filter((user) => isStudioClientUser(user) || extra.has(user.id))
}

export function studioClientPickerLabel(
  client: NamedPerson & { displayName?: string; isAdmin?: boolean | null },
): string {
  const name = getFullName(client) || client.displayName || ''
  return client.isAdmin ? `${name} (Admin)` : name
}

export function parseAlsoClientFlag(value: unknown): boolean | undefined {
  if (value === undefined) return undefined
  if (typeof value === 'boolean') return value
  return undefined
}

export function parseAdminAlsoClientUpdate(body: Record<string, unknown>): {
  userId?: number
  alsoClient?: boolean
  error?: string
} {
  const userId = Number(body.userId)
  if (!userId || Number.isNaN(userId)) return { error: 'User is required.' }
  if (!Object.prototype.hasOwnProperty.call(body, 'alsoClient')) {
    return { error: 'Include as client is required.' }
  }
  if (typeof body.alsoClient !== 'boolean') {
    return { error: 'Include as client must be true or false.' }
  }
  return { userId, alsoClient: body.alsoClient }
}
