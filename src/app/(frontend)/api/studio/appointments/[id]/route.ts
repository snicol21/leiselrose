import { NextResponse } from 'next/server'
import { applyAppointmentSetLink, toStudioAppointmentRecord } from '@/lib/appointment-sets'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import type { Appointment } from '@/payload-types'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const { id } = await params
  const appointmentId = Number(id)
  if (!Number.isFinite(appointmentId)) return jsonError('Appointment not found.', 404)

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const payload = await getPayloadClient()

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
    status?: 'scheduled' | 'canceled'
  } = {}

  if (body.status !== undefined) {
    if (body.status !== 'canceled' && body.status !== 'scheduled') {
      return jsonError('Choose a valid appointment status.')
    }
    data.status = body.status
  }

  if (body.scheduledFor !== undefined) {
    const scheduled = new Date(String(body.scheduledFor))
    if (Number.isNaN(scheduled.getTime())) return jsonError('Enter a valid date and time.')
    data.scheduledFor = scheduled.toISOString()
  }

  if (body.plannedStyle !== undefined) data.plannedStyle = String(body.plannedStyle || '')
  if (body.notes !== undefined) data.notes = String(body.notes || '')

  if (!Object.keys(data).length) return jsonError('Nothing to update.')

  if (appointment.status === 'canceled' && data.status !== 'scheduled') {
    return jsonError('Canceled appointments cannot be updated.')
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
