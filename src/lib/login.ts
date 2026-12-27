import type { Payload } from 'payload'
import type { User } from '@/payload-types'
import { recordSuccessfulLogin } from './login-activity'
import { looksLikeEmail, normalizePhoneToE164 } from './phone'

export async function findUserForLogin(payload: Payload, identifier: string): Promise<User | null> {
  const trimmed = identifier.trim()
  if (!trimmed) return null

  if (looksLikeEmail(trimmed)) {
    const byEmail = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      where: { email: { equals: trimmed.toLowerCase() } },
    })
    return (byEmail.docs[0] as User | undefined) ?? null
  }

  const phone = normalizePhoneToE164(trimmed)
  if (!phone) return null

  const byPhone = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { phone: { equals: phone } },
  })
  return (byPhone.docs[0] as User | undefined) ?? null
}

export async function loginWithPassword(payload: Payload, email: string, password: string) {
  const login = await payload.login({
    collection: 'users',
    data: { email, password },
  })
  if (login.user) {
    await recordSuccessfulLogin(payload, login.user as User)
  }
  return login
}
