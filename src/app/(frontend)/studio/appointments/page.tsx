import { AppointmentsManager } from '@/components/AppointmentsManager'
import { toLinkableSetOption, toStudioAppointmentRecord } from '@/lib/appointment-sets'
import { formatDateTime } from '@/lib/analytics'
import { getPayloadClient } from '@/lib/payload'
import type { Appointment, NailSet } from '@/payload-types'

export default async function StudioAppointmentsPage() {
  const payload = await getPayloadClient()
  const [clients, appointments, sets] = await Promise.all([
    payload.find({
      collection: 'users',
      overrideAccess: true,
      limit: 200,
      sort: 'displayName',
      where: { role: { equals: 'client' } },
    }),
    payload.find({
      collection: 'appointments',
      overrideAccess: true,
      depth: 2,
      limit: 200,
      sort: 'scheduledFor',
    }),
    payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 1,
      limit: 1000,
      sort: '-completedAt',
    }),
  ])

  const appointmentRows = appointments.docs
    .map((doc) => toStudioAppointmentRecord(doc as Appointment))
    .filter((row): row is NonNullable<typeof row> => row != null)
  const appointmentLabels = new Map(
    appointmentRows.map((row) => [row.id, `${row.clientName} · ${formatDateTime(row.scheduledFor)}`]),
  )

  return (
    <>
      <h1 className="page-title">Appointments</h1>
      <p className="lede">
        Schedule visits, send reminder texts, and link a finished nail set to a past appointment. When texting is in
        test mode, messages are logged instead of sent.
      </p>
      <AppointmentsManager
        clients={clients.docs.map((client) => ({ id: client.id, displayName: client.displayName }))}
        appointments={appointmentRows}
        sets={sets.docs.map((doc) => toLinkableSetOption(doc as NailSet, appointmentLabels))}
      />
    </>
  )
}
