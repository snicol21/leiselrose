import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { parseStudioActivityItemId } from '@/lib/studio-activity-feed'
import { markStudioActivityItemSeen, markStudioActivitySeen } from '@/lib/studio-activity-query'

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const body = (await request.json().catch(() => ({}))) as { itemId?: unknown }
  const payload = await getPayloadClient()

  if (body && typeof body === 'object' && body.itemId != null && body.itemId !== '') {
    const itemId = parseStudioActivityItemId(body.itemId)
    if (!itemId) return jsonError('Choose a valid activity item.')
    const seen = await markStudioActivityItemSeen(payload, auth.user.id, itemId)
    return NextResponse.json(seen)
  }

  const seen = await markStudioActivitySeen(payload, auth.user.id)
  return NextResponse.json(seen)
}
