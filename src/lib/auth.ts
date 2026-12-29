import { headers as getHeaders } from 'next/headers'
import { cache } from 'react'
import type { User } from '@/payload-types'
import { canClientSignIn } from './invite-status'
import { getPayloadClient } from './payload'

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const payload = await getPayloadClient()
  const headers = await getHeaders()
  const { user } = await payload.auth({ headers })
  const current = (user as User | null) ?? null
  if (!current || !canClientSignIn(current)) return null
  return current
})
