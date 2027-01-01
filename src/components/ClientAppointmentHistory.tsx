'use client'

import { AppointmentSetLinker } from './AppointmentSetLinker'
import { EmptyState } from './EmptyState'
import { DelayedLoading } from './DelayedLoading'
import { AppointmentCardSkeleton, FetchErrorState, SkeletonScreen } from './Skeleton'
import { formatDateTime } from '@/lib/analytics'
import { resolveListViewState } from '@/lib/list-view-state'
import { isHistoricalAppointment, type LinkableSetOption, type StudioAppointmentRecord } from '@/lib/appointment-set-options'

export function ClientAppointmentHistory({
  appointments,
  sets,
  loaded = true,
  error = null,
}: {
  appointments: StudioAppointmentRecord[]
  sets: LinkableSetOption[]
  loaded?: boolean
  error?: string | null
}) {
  const view = resolveListViewState({ loaded, error, count: appointments.length })

  if (view === 'loading') {
    return (
      <DelayedLoading active>
        <SkeletonScreen label="Loading appointments">
          <AppointmentCardSkeleton />
          <AppointmentCardSkeleton />
        </SkeletonScreen>
      </DelayedLoading>
    )
  }

  if (view === 'error') {
    return (
      <FetchErrorState
        title="Could not load appointments"
        body={error || 'Give it another try in a moment.'}
      />
    )
  }

  if (view === 'empty') {
    return (
      <EmptyState
        title="No appointments yet"
        body="Add an appointment, then link the finished nail set from this history."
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
