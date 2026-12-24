import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { normalizePhoneToE164 } from '@/lib/phone'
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
      email: client.email,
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
  const email = String(body.email || '').trim().toLowerCase()
  if (!displayName || !email) return jsonError('Name and email are required.')

  const payload = await getPayloadClient()
  const created = await payload.create({
    collection: 'users',
    overrideAccess: true,
    data: {
      displayName,
      email,
      password: randomBytes(18).toString('base64url'),
      role: 'client',
      phone: normalizePhoneToE164(body.phone) || String(body.phone || '') || undefined,
      smsOptIn: Boolean(body.smsOptIn),
    },
  })

  return NextResponse.json({ id: created.id })
}
