import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getFullName } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import { sendStudioSms } from '@/lib/sms'
import { reminderResultMessage, smsStatusLabel } from '@/lib/sms-labels'
import { reminderSmsBody } from '@/lib/sms-templates'
import type { User } from '@/payload-types'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const payload = await getPayloadClient()

  let appointment
  try {
    appointment = await payload.findByID({
      collection: 'appointments',
      id,
      depth: 1,
      overrideAccess: true,
    })
  } catch {
    return jsonError('Appointment not found.', 404)
  }

  if (appointment.status === 'canceled') {
    return jsonError('Canceled appointments cannot receive reminders.')
  }

  const client = appointment.client as User
  if (!client?.id) return jsonError('Appointment client is missing.', 400)

  const sms = await sendStudioSms({
    payload,
    client,
    kind: 'reminder',
    body: reminderSmsBody(appointment.scheduledFor, {
      firstName: client.firstName,
      lastName: client.lastName,
      displayName: client.displayName,
    }),
  })

  if (sms.status === 'sent' || sms.status === 'dry_run') {
    await payload.update({
      collection: 'appointments',
      id: appointment.id,
      overrideAccess: true,
      data: { reminderSentAt: new Date().toISOString() },
    })
  }

  const clientName = getFullName(client) || 'client'
  return NextResponse.json({
    status: sms.status,
    label: smsStatusLabel(sms.status),
    error: sms.error || null,
    message: reminderResultMessage(sms.status, clientName, sms.error),
  })
}
