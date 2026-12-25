import type { Payload } from 'payload'
import type { User } from '@/payload-types'

export async function recordSuccessfulLogin(payload: Payload, user: User): Promise<User> {
  const now = new Date().toISOString()
  const data: {
    lastLoginAt: string
    firstSignedInAt?: string
    inviteAcceptedAt?: string
  } = { lastLoginAt: now }

  if (!user.firstSignedInAt) data.firstSignedInAt = user.inviteAcceptedAt || now
  if (user.role === 'client' && !user.inviteAcceptedAt) data.inviteAcceptedAt = now

  const updated = await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data,
  })
  return updated as User
}
