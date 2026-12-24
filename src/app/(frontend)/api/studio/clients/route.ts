import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { normalizePhoneToE164, placeholderEmailForPhone, visibleEmail } from '@/lib/phone'
import { issueClientInvite } from '@/lib/client-invites'
import { randomBytes } from 'node:crypto'

export async function GET() {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: { role: { equals: 'client' } },
  })
  return NextResponse.json({
    clients: result.docs.map((client) => ({
      id: client.id,
      displayName: client.displayName,
      email: visibleEmail(client.email),
      phone: client.phone,
      smsOptIn: client.smsOptIn,
      smsOptedOutAt: client.smsOptedOutAt,
      inviteAcceptedAt: client.inviteAcceptedAt,
      inviteExpiresAt: client.inviteExpiresAt,
    })),
  })
}

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const body = await request.json().catch(() => ({}))
  const displayName = String(body.displayName || '').trim()
  const phone = normalizePhoneToE164(String(body.phone || ''))
  const emailInput = String(body.email || '').trim().toLowerCase()
  if (!displayName || !phone) return jsonError('Name and phone number are required.')

  const payload = await getPayloadClient()
  const duplicate = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { phone: { equals: phone } },
  })
  if (duplicate.totalDocs > 0) return jsonError('That phone number is already on file.')

  try {
    const created = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        displayName,
        email: emailInput || placeholderEmailForPhone(phone),
        password: randomBytes(18).toString('base64url'),
        role: 'client',
        phone,
        smsOptIn: body.smsOptIn !== false,
      },
    })

    const invite = await issueClientInvite({
      payload,
      client: created,
      sendSms: body.sendSms !== false,
    })

    return NextResponse.json({
      id: created.id,
      inviteUrl: invite.inviteUrl,
      smsStatus: invite.smsStatus,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not add client.'
    return jsonError(message)
  }
}
