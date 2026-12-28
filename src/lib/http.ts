import { NextResponse } from 'next/server'
import { isStaff } from './access'
import { getCurrentUser } from './auth'
import { getPayloadClient } from './payload'
import { PWA_PRIVATE_CACHE_CONTROL } from './pwa-request-policy'

export function jsonError(message: string, status = 400) {
  return NextResponse.json(
    { error: message },
    {
      status,
      headers: {
        'Cache-Control': PWA_PRIVATE_CACHE_CONTROL,
        Vary: 'Cookie',
      },
    },
  )
}

export async function requireStaffRequest() {
  const user = await getCurrentUser()
  if (!user || !isStaff(user)) {
    return { user: null, error: jsonError('Studio access required.', 401) }
  }
  return { user, error: null }
}

export async function requireStaffPayload() {
  const auth = await requireStaffRequest()
  if (auth.error) {
    return { user: null, payload: null, error: auth.error }
  }
  return { user: auth.user, payload: await getPayloadClient(), error: null }
}

export function parsePositiveId(id: string): number | null {
  const value = Number(id)
  return Number.isFinite(value) ? value : null
}

export function parseTags(value: FormDataEntryValue | string | null): { tag: string }[] {
  return String(value || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => ({ tag }))
}
