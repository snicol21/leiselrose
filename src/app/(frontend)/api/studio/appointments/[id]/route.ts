import { NextResponse } from 'next/server'
import { applyAppointmentSetLink, toStudioAppointmentRecord } from '@/lib/appointment-sets'
import { readAppointmentPatch } from '@/lib/studio-route'
import { jsonError } from '@/lib/http'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { parseStudioInstant } from '@/lib/studio-time'
import type { Appointment } from '@/payload-types'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const patch = await readAppointmentPatch(request, params)
  if (patch.error) return patch.error
  const appointmentId = patch.appointmentId
  const payload = patch.payload
  const body = patch.body

  let appointment: Appointment
  try {
    appointment = (await payload.findByID({
      collection: 'appointments',
      id: appointmentId,
      depth: 2,
      overrideAccess: true,
    })) as Appointment
  } catch {
    return jsonError('Appointment not found.', 404)
  }

  const data: {
    scheduledFor?: string
    plannedStyle?: string
    notes?: string
    status?: 'scheduled' | 'canceled' | 'completed'
  } = {}

  if (body.status !== undefined) {
    if (body.status !== 'canceled' && body.status !== 'scheduled' && body.status !== 'completed') {
      return jsonError('Choose a valid appointment status.')
    }
    data.status = body.status
  }

  if (body.scheduledFor !== undefined) {
    const scheduled = parseStudioInstant(String(body.scheduledFor))
    if (!scheduled) return jsonError('Enter a valid date and time.')
    data.scheduledFor = scheduled.toISOString()
  }

  if (body.plannedStyle !== undefined) data.plannedStyle = String(body.plannedStyle || '')
  if (body.notes !== undefined) data.notes = String(body.notes || '')

  if (!Object.keys(data).length) return jsonError('Nothing to update.')

  if (appointment.status === 'canceled' && data.status !== 'scheduled') {
    return jsonError('Canceled appointments cannot be updated.')
  }

  if (appointment.status === 'completed' && data.status === 'canceled') {
    return jsonError('Completed appointments cannot be canceled.')
  }

  await payload.update({
    collection: 'appointments',
    id: appointmentId,
    overrideAccess: true,
    data,
  })

  if (data.status === 'canceled') {
    const unlink = await applyAppointmentSetLink(payload, appointmentId, null)
    if (unlink.error) return jsonError(unlink.error, unlink.status || 400)
  }

  const updated = (await payload.findByID({
    collection: 'appointments',
    id: appointmentId,
    depth: 2,
    overrideAccess: true,
  })) as Appointment
  const record = toStudioAppointmentRecord(updated)
  revalidateStudioPaths({
    clientId: record?.clientId,
    setId: record?.nailSet?.id,
  })

  return NextResponse.json({ appointment: record })
}
