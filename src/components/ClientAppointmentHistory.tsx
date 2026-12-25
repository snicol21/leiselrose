'use client'

import { AppointmentSetLinker } from './AppointmentSetLinker'
import { EmptyState } from './EmptyState'
import { formatDateTime } from '@/lib/analytics'
import { isHistoricalAppointment, type LinkableSetOption, type StudioAppointmentRecord } from '@/lib/appointment-sets'

export function ClientAppointmentHistory({
  appointments,
  sets,
}: {
  appointments: StudioAppointmentRecord[]
  sets: LinkableSetOption[]
}) {
  if (!appointments.length) {
    return (
      <EmptyState
        title="No appointments yet"
        body="Schedule a visit, then link the finished nail set from this history."
      />
    )
  }

  return (
    <div className="stack">
      {appointments.map((appointment) => {
        const historical = isHistoricalAppointment(appointment)
        return (
          <article className="panel stack" key={appointment.id}>
            <h3>{appointment.plannedStyle || 'Open style'}</h3>
            <p className="status-badge">
              {appointment.status === 'completed'
                ? 'Completed'
                : appointment.status === 'canceled'
                  ? 'Canceled'
                  : historical
                    ? 'Past appointment'
                    : 'Scheduled'}
              {` · ${formatDateTime(appointment.scheduledFor)}`}
            </p>
            {appointment.notes ? <p className="meta">{appointment.notes}</p> : null}
            {appointment.status === 'canceled' ? (
              <p className="meta">Canceled appointments stay unlinked from nail sets.</p>
            ) : (
              <AppointmentSetLinker
                appointmentId={appointment.id}
                clientId={appointment.clientId}
                clientName={appointment.clientName}
                linkedSet={appointment.nailSet}
                sets={sets}
              />
            )}
          </article>
        )
      })}
    </div>
  )
}
