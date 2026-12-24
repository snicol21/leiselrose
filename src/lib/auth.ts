import { headers as getHeaders } from 'next/headers'
import type { User } from '@/payload-types'
import { isStaff } from './access'
import { getPayloadClient } from './payload'

export async function getCurrentUser(): Promise<User | null> {
  const payload = await getPayloadClient()
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })
  return (user as User | null) ?? null
}

export async function requireStaff(): Promise<User> {
  const user = await getCurrentUser()
  if (!user || !isStaff(user)) {
    throw new Error('STAFF_REQUIRED')
  }
  return user
}

export async function requireClient(): Promise<User> {
  const user = await getCurrentUser()
  if (!user || user.role !== 'client') {
    throw new Error('CLIENT_REQUIRED')
  }
  return user
}
