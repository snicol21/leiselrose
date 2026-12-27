import { randomUUID } from 'node:crypto'
import { getFieldsToSign, jwtSign, type Payload } from 'payload'
import type { User } from '@/payload-types'
import { SESSION_MAX_AGE_SECONDS } from './constants'

type SessionUser = User & { _sid?: string | null }

export function remainingSessionsAfterLogout(
  sessions: User['sessions'],
  sid: string | null | undefined,
  now: Date = new Date(),
): NonNullable<User['sessions']> {
  return (sessions || []).filter((session) => {
    if (sid && session.id === sid) return false
    if (!sid) return false
    return new Date(session.expiresAt) > now
  })
}

export async function revokeRequestSession(payload: Payload, headers: Headers): Promise<void> {
  const { user } = await payload.auth({ headers })
  const current = (user as SessionUser | null) ?? null
  if (!current) return

  const sessions = remainingSessionsAfterLogout(current.sessions, current._sid)
  await payload.update({
    collection: 'users',
    id: current.id,
    overrideAccess: true,
    data: { sessions },
  })
}

export async function issueUserSession(payload: Payload, user: User) {
  const sid = randomUUID()
  const now = new Date()
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000).toISOString()
  const existing = (user.sessions || []).filter((session) => new Date(session.expiresAt) > now)
  const sessions = [...existing, { id: sid, createdAt: now.toISOString(), expiresAt }]

  const updated = await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: { sessions },
  })

  const collectionConfig = payload.collections.users.config
  const fieldsToSign = getFieldsToSign({
    collectionConfig,
    email: updated.email,
    sid,
    user: updated as never,
  })
  const { token, exp } = await jwtSign({
    fieldsToSign,
    secret: payload.secret,
    tokenExpiration: SESSION_MAX_AGE_SECONDS,
  })

  return { token, exp, maxAge: SESSION_MAX_AGE_SECONDS }
}

export function sessionCookieOptions() {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    maxAge: SESSION_MAX_AGE_SECONDS,
  }
}
