import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { issueClientInvite } from '@/lib/client-invites'
import { getPayloadClient } from '@/lib/payload'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const payload = await getPayloadClient()

  let client
  try {
    client = await payload.findByID({ collection: 'users', id, overrideAccess: true })
  } catch {
    return jsonError('Client not found.', 404)
  }
  if (client.role !== 'client') return jsonError('Client not found.', 404)

  const invite = await issueClientInvite({
    payload,
    client,
    sendSms: Boolean(body.sendSms),
  })

  return NextResponse.json(invite)
}
