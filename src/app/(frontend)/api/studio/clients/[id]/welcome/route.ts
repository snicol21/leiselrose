import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { hasWelcomeInviteContact, WELCOME_INVITE_CONTACT_HINT } from '@/lib/phone'
import { enableAndSendWelcomeInvite } from '@/lib/welcome'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const payload = await getPayloadClient()

  let client
  try {
    client = await payload.findByID({ collection: 'users', id, overrideAccess: true })
  } catch {
    return jsonError('Client not found.', 404)
  }
  if (client.role !== 'client') return jsonError('Client not found.', 404)

  if (!hasWelcomeInviteContact(client)) {
    return jsonError(WELCOME_INVITE_CONTACT_HINT, 400)
  }

  try {
    const result = await enableAndSendWelcomeInvite({ payload, client })
    return NextResponse.json(result)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not send the welcome invite.'
    if (message === WELCOME_INVITE_CONTACT_HINT) return jsonError(message, 400)
    throw error
  }
}
