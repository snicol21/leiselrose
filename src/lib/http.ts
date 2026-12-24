import { NextResponse } from 'next/server'
import { isStaff } from './access'
import { getCurrentUser } from './auth'

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status })
}

export async function requireStaffRequest() {
  const user = await getCurrentUser()
  if (!user || !isStaff(user)) {
    return { user: null, error: jsonError('Studio access required.', 401) }
  }
  return { user, error: null }
}

export function parseTags(value: FormDataEntryValue | null): { tag: string }[] {
  return String(value || '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => ({ tag }))
}
