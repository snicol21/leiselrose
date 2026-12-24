import { AppointmentsManager } from '@/components/AppointmentsManager'
import { getPayloadClient } from '@/lib/payload'
import type { Appointment, User } from '@/payload-types'

export default async function StudioAppointmentsPage() {
  const payload = await getPayloadClient()
  const [clients, appointments] = await Promise.all([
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
      depth: 1,
      limit: 200,
      sort: 'scheduledFor',
    }),
  ])

  return (
    <>
      <h1 className="page-title">Appointments</h1>
      <p className="lede">Schedule sets and send Twilio reminder texts. Dry-run mode logs messages when Twilio is unset.</p>
      <AppointmentsManager
        clients={clients.docs.map((client) => ({ id: client.id, displayName: client.displayName }))}
        appointments={appointments.docs.map((doc) => {
          const appointment = doc as Appointment
          const client = typeof appointment.client === 'object' ? (appointment.client as User) : null
          return {
            id: appointment.id,
            scheduledFor: appointment.scheduledFor,
            plannedStyle: appointment.plannedStyle,
            status: appointment.status,
            reminderSentAt: appointment.reminderSentAt,
            clientName: client?.displayName || 'Client',
          }
        })}
      />
    </>
  )
}
