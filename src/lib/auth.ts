import { headers as getHeaders } from 'next/headers'
import type { User } from '@/payload-types'
import { getPayloadClient } from './payload'

export async function getCurrentUser(): Promise<User | null> {
  const payload = await getPayloadClient()
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })
  return (user as User | null) ?? null
}
