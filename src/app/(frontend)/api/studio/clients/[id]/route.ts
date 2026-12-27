import { NextResponse } from 'next/server'
import { withLockedRows } from '@/lib/db-lock'
import { normalizeEmail } from '@/lib/email'
import { jsonError, requireStaffPayload } from '@/lib/http'
import { parsePersonNameInput } from '@/lib/names'
import { isPlaceholderEmail, normalizePhoneToE164, placeholderEmailForPhone, visibleEmail } from '@/lib/phone'
import { canOpenStudioClientHistory, findUserByUniqueField, loadStudioUserById, toStudioClientSummary } from '@/lib/studio-clients'
import { requireStaffClientRequest } from '@/lib/studio-route'
import { STALE_CLIENT_UPDATE_ERROR, updatedAtMatches } from '@/lib/stale-update'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaffPayload()
  if (staff.error) return staff.error
  const { id } = await params
  const payload = staff.payload
  try {
    const client = await loadStudioUserById(payload, id)
    if (!client || !(await canOpenStudioClientHistory(payload, client))) return jsonError('Client not found.', 404)
    const sets = await payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 0,
      sort: '-completedAt',
      where: { client: { equals: client.id } },
    })
    return NextResponse.json({
      client: toStudioClientSummary(client),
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
  const staff = await requireStaffClientRequest(params)
  if (staff.error) return staff.error
  const body = await request.json().catch(() => ({}))
  const payload = staff.payload
  const client = staff.client

  if (!updatedAtMatches(client.updatedAt, body.updatedAt)) {
    return jsonError(STALE_CLIENT_UPDATE_ERROR, 409)
  }

  try {
    return await withLockedRows(payload, [{ table: 'users', id: client.id }], async (req) => {
      const fresh = (await payload.findByID({
        collection: 'users',
        id: client.id,
        overrideAccess: true,
        req,
      })) as typeof client
      if (!updatedAtMatches(fresh.updatedAt, body.updatedAt)) {
        return jsonError(STALE_CLIENT_UPDATE_ERROR, 409)
      }

      const parsedName = parsePersonNameInput({
        firstName: body.firstName ?? fresh.firstName,
        lastName: body.lastName === undefined ? fresh.lastName : body.lastName,
        displayName: body.displayName ?? fresh.displayName,
      })
      const phoneInput = body.phone === undefined ? fresh.phone || '' : String(body.phone || '').trim()
      const phone = phoneInput ? normalizePhoneToE164(phoneInput) : null
      const emailInput =
        body.email === undefined ? visibleEmail(fresh.email) || '' : String(body.email || '')
      const email = normalizeEmail(emailInput)

      if ('error' in parsedName || (!phone && !email)) {
        return jsonError('First name and a phone number or email address are required.')
      }
      if (phoneInput && !phone) return jsonError('Enter a valid phone number.')

      if (phone && phone !== fresh.phone && (await findUserByUniqueField(payload, 'phone', phone))) {
        return jsonError('That phone number is already on file.')
      }
      if (email && email !== fresh.email && (await findUserByUniqueField(payload, 'email', email))) {
        return jsonError('That email address is already on file.')
      }

      const nextEmail = email || (phone ? placeholderEmailForPhone(phone) : fresh.email)
      if (!nextEmail || (isPlaceholderEmail(nextEmail) && !phone)) {
        return jsonError('First name and a phone number or email address are required.')
      }

      const updated = await payload.update({
        collection: 'users',
        id: fresh.id,
        overrideAccess: true,
        req,
        data: {
          firstName: parsedName.firstName,
          lastName: parsedName.lastName,
          displayName: parsedName.displayName,
          phone: phone,
          email: nextEmail,
          smsOptIn: Boolean(phone) && (body.smsOptIn ?? fresh.smsOptIn),
        },
      })

      return NextResponse.json(toStudioClientSummary(updated))
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update client.'
    return jsonError(message)
  }
}
