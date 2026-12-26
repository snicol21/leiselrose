import { NextResponse } from 'next/server'
import { normalizeEmail } from '@/lib/email'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getFullName, parsePersonNameInput } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import { isPlaceholderEmail, normalizePhoneToE164, placeholderEmailForPhone, visibleEmail } from '@/lib/phone'
import { canOpenStudioClientHistory } from '@/lib/studio-clients'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const payload = await getPayloadClient()
  try {
    const client = await payload.findByID({
      collection: 'users',
      id,
      overrideAccess: true,
    })
    if (!(await canOpenStudioClientHistory(payload, client))) return jsonError('Client not found.', 404)
    const sets = await payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 0,
      sort: '-completedAt',
      where: { client: { equals: client.id } },
    })
    return NextResponse.json({
      client: {
        id: client.id,
        firstName: client.firstName,
        lastName: client.lastName,
        displayName: getFullName(client) || client.displayName,
        email: visibleEmail(client.email),
        phone: client.phone,
        smsOptIn: client.smsOptIn,
      },
      sets: sets.docs.map((set) => ({
        id: set.id,
        title: set.title,
        completedAt: set.completedAt,
        technique: set.technique || null,
      })),
    })
  } catch {
    return jsonError('Client not found.', 404)
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const payload = await getPayloadClient()

  try {
    const client = await payload.findByID({
      collection: 'users',
      id,
      overrideAccess: true,
    })
    if (client.role !== 'client') return jsonError('Client not found.', 404)

    const parsedName = parsePersonNameInput({
      firstName: body.firstName ?? client.firstName,
      lastName: body.lastName === undefined ? client.lastName : body.lastName,
      displayName: body.displayName ?? client.displayName,
    })
    const phoneInput = body.phone === undefined ? client.phone || '' : String(body.phone || '').trim()
    const phone = phoneInput ? normalizePhoneToE164(phoneInput) : null
    const emailInput =
      body.email === undefined ? visibleEmail(client.email) || '' : String(body.email || '')
    const email = normalizeEmail(emailInput)

    if ('error' in parsedName || (!phone && !email)) {
      return jsonError('First name and a phone number or email address are required.')
    }
    if (phoneInput && !phone) return jsonError('Enter a valid phone number.')

    if (phone && phone !== client.phone) {
      const duplicatePhone = await payload.find({
        collection: 'users',
        overrideAccess: true,
        limit: 1,
        where: { phone: { equals: phone } },
      })
      if (duplicatePhone.totalDocs > 0) return jsonError('That phone number is already on file.')
    }
    if (email && email !== client.email) {
      const duplicateEmail = await payload.find({
        collection: 'users',
        overrideAccess: true,
        limit: 1,
        where: { email: { equals: email } },
      })
      if (duplicateEmail.totalDocs > 0) return jsonError('That email address is already on file.')
    }

    const nextEmail = email || (phone ? placeholderEmailForPhone(phone) : client.email)
    if (!nextEmail || (isPlaceholderEmail(nextEmail) && !phone)) {
      return jsonError('First name and a phone number or email address are required.')
    }

    const updated = await payload.update({
      collection: 'users',
      id: client.id,
      overrideAccess: true,
      data: {
        firstName: parsedName.firstName,
        lastName: parsedName.lastName,
        displayName: parsedName.displayName,
        phone: phone,
        email: nextEmail,
        smsOptIn: Boolean(phone) && (body.smsOptIn ?? client.smsOptIn),
      },
    })

    return NextResponse.json({
      id: updated.id,
      firstName: updated.firstName,
      lastName: updated.lastName,
      displayName: getFullName(updated) || updated.displayName,
      email: visibleEmail(updated.email),
      phone: updated.phone,
      smsOptIn: updated.smsOptIn,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update client.'
    return jsonError(message)
  }
}
