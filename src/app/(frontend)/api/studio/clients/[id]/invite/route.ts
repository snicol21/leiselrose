import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { appUrl, createInviteToken, hashInviteToken, inviteExpiryDate } from '@/lib/invites'
import { getPayloadClient } from '@/lib/payload'
import { sendStudioSms } from '@/lib/sms'
import { inviteSmsBody } from '@/lib/sms-templates'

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

  const token = createInviteToken()
  await payload.update({
    collection: 'users',
    id: client.id,
    overrideAccess: true,
    data: {
      inviteTokenHash: hashInviteToken(token),
      inviteExpiresAt: inviteExpiryDate().toISOString(),
      inviteAcceptedAt: null,
    },
  })

  const inviteUrl = appUrl(`/invite/${token}`)
  let smsStatus: string | null = null
  if (body.sendSms) {
    const sms = await sendStudioSms({
      payload,
      client,
      kind: 'invite',
      body: inviteSmsBody(inviteUrl),
    })
    smsStatus = sms.status
  }

  return NextResponse.json({ inviteUrl, smsStatus })
}
