import { AppointmentsManager } from '@/components/AppointmentsManager'
import { toLinkableSetOption, toStudioAppointmentRecord } from '@/lib/appointment-sets'
import { formatDateTime } from '@/lib/analytics'
import { getPayloadClient } from '@/lib/payload'
import { listStudioClients } from '@/lib/studio-clients'
import type { Appointment, NailSet } from '@/payload-types'

export default async function StudioAppointmentsPage() {
  const payload = await getPayloadClient()
  const [clients, appointments, sets] = await Promise.all([
    listStudioClients(),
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
        Add visits, review automatic reminder times, and link a finished nail set to a past appointment.
      </p>
      <AppointmentsManager
        clients={clients.map((client) => ({
          id: client.id,
          displayName: client.displayName,
          isAdmin: client.isAdmin,
        }))}
        appointments={appointmentRows}
        sets={sets.docs.map((doc) => toLinkableSetOption(doc as NailSet, appointmentLabels))}
        loaded
      />
    </>
  )
}
