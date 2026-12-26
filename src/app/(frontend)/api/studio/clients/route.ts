import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { isStaff } from '@/lib/access'
import { sendWelcomeText } from '@/lib/client-invites'
import { normalizeEmail } from '@/lib/email'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getFullName, parsePersonNameInput } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import { normalizePhoneToE164, placeholderEmailForPhone, visibleEmail } from '@/lib/phone'
import { isAlsoClient, studioClientsWhere } from '@/lib/studio-clients'

export async function GET() {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: studioClientsWhere(),
  })
  return NextResponse.json({
    clients: result.docs.map((client) => ({
      id: client.id,
      firstName: client.firstName,
      lastName: client.lastName,
      displayName: getFullName(client) || client.displayName,
      email: visibleEmail(client.email),
      phone: client.phone,
      smsOptIn: client.smsOptIn,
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
  if (phone) {
    const duplicatePhone = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      where: { phone: { equals: phone } },
    })
    if (duplicatePhone.totalDocs > 0) return jsonError('That phone number is already on file.')
  }
  if (email) {
    const duplicateEmail = await payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 1,
      where: { email: { equals: email } },
    })
    if (duplicateEmail.totalDocs > 0) return jsonError('That email address is already on file.')
  }

  try {
    const created = await payload.create({
      collection: 'users',
      overrideAccess: true,
      data: {
        firstName: parsedName.firstName,
        lastName: parsedName.lastName,
        displayName: parsedName.displayName,
        email: email || placeholderEmailForPhone(phone!),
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
