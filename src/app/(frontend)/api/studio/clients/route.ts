import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { isStaff } from '@/lib/access'
import { sendWelcomeText } from '@/lib/client-invites'
import { normalizeEmail } from '@/lib/email'
import { jsonError, requireStaffPayload, requireStaffRequest } from '@/lib/http'
import { parsePersonNameInput } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import { normalizePhoneToE164, placeholderEmailForPhone } from '@/lib/phone'
import { findUserByUniqueField, isAlsoClient, studioClientsWhere, toStudioClientSummary } from '@/lib/studio-clients'
import { listStudioUsers } from '@/lib/studio-route'

export async function GET() {
  const staff = await requireStaffPayload()
  if (staff.error) return staff.error
  const result = await listStudioUsers(staff.payload, studioClientsWhere())
  return NextResponse.json({
    clients: result.docs.map((client) => ({
      ...toStudioClientSummary(client),
      smsOptedOutAt: client.smsOptedOutAt,
      inviteAcceptedAt: client.inviteAcceptedAt,
      inviteExpiresAt: client.inviteExpiresAt,
      accountEnabled: client.accountEnabled,
      welcomeSentAt: client.welcomeSentAt,
      isStudioAdmin: isStaff(client),
      alsoClient: isAlsoClient(client.alsoClient),
    })),
  })
}

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const body = await request.json().catch(() => ({}))
  const parsedName = parsePersonNameInput(body)
  const phoneInput = String(body.phone || '').trim()
  const phone = phoneInput ? normalizePhoneToE164(phoneInput) : null
  const email = normalizeEmail(body.email)
  if ('error' in parsedName || (!phone && !email)) {
    return jsonError('First name and a phone number or email address are required.')
  }
  if (phoneInput && !phone) return jsonError('Enter a valid phone number.')

  const payload = await getPayloadClient()
  if (phone && (await findUserByUniqueField(payload, 'phone', phone))) {
    return jsonError('That phone number is already on file.')
  }
  if (email && (await findUserByUniqueField(payload, 'email', email))) {
    return jsonError('That email address is already on file.')
  }

  try {
    const created = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        firstName: parsedName.firstName,
        lastName: parsedName.lastName,
        displayName: parsedName.displayName,
        email: email || placeholderEmailForPhone(phone || ''),
        password: randomBytes(18).toString('base64url'),
        role: 'client',
        phone: phone || undefined,
        smsOptIn: Boolean(phone) && body.smsOptIn !== false,
        accountEnabled: false,
      },
    })

    const welcome = await sendWelcomeText({
      payload,
      client: created,
      sendSms: false,
    })

    return NextResponse.json({
      id: created.id,
      inviteUrl: welcome.inviteUrl,
      smsStatus: welcome.smsStatus,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not add client.'
    return jsonError(message)
  }
}
