import { NextResponse } from 'next/server'
import { applyAppointmentSetLink, toStudioAppointmentRecord } from '@/lib/appointment-sets'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { relationId } from '@/lib/studio-sets'
import { requireLinkableStudioClient } from '@/lib/studio-clients'
import type { Appointment } from '@/payload-types'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const { id } = await params
  const appointmentId = Number(id)
  if (!Number.isFinite(appointmentId)) return jsonError('Appointment not found.', 404)

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  let nextSetId: number | null = null
  if (body.nailSetId !== undefined && body.nailSetId !== null && String(body.nailSetId).trim() !== '') {
    nextSetId = relationId(body.nailSetId)
    if (nextSetId == null) return jsonError('Choose an existing nail set.')
  }

  const payload = await getPayloadClient()
  try {
    const existing = (await payload.findByID({
      collection: 'appointments',
      id: appointmentId,
      overrideAccess: true,
      depth: 0,
    })) as Appointment
    const appointmentClientId = relationId(existing.client)
    if (appointmentClientId != null) {
      const linked = await requireLinkableStudioClient(payload, appointmentClientId, {
        alreadyLinkedId: appointmentClientId,
      })
      if ('error' in linked) return jsonError(linked.error)
    }
  } catch {
    return jsonError('Appointment not found.', 404)
  }
  const result = await applyAppointmentSetLink(payload, appointmentId, nextSetId)
  if (result.error) return jsonError(result.error, result.status || 400)

  const appointment = result.appointment as Appointment
  const record = toStudioAppointmentRecord(appointment)
  revalidateStudioPaths({
    setId: nextSetId,
    clientId: record?.clientId,
    previousClientId: result.previousClientId,
  })
  if (record?.nailSet?.id) {
    revalidateStudioPaths({ setId: record.nailSet.id, clientId: record.clientId })
  }

  return NextResponse.json({ appointment: record })
}
