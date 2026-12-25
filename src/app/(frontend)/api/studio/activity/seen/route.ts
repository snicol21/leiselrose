import { NextResponse } from 'next/server'
import { requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { markStudioActivitySeen } from '@/lib/studio-activity-query'

export async function POST() {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const payload = await getPayloadClient()
  const lastActivitySeenAt = await markStudioActivitySeen(payload, auth.user.id)
  return NextResponse.json({ lastActivitySeenAt })
}
