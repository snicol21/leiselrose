'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppointmentSetLinker } from './AppointmentSetLinker'
import { EmptyState } from './EmptyState'
import { useToast } from './ToastProvider'
import { formatDateTime } from '@/lib/analytics'
import { isHistoricalAppointment, type LinkableSetOption, type StudioAppointmentRecord } from '@/lib/appointment-sets'

export type ClientOption = { id: number; displayName: string }

export function AppointmentsManager({
  clients,
  appointments,
  sets,
}: {
  clients: ClientOption[]
  appointments: StudioAppointmentRecord[]
  sets: LinkableSetOption[]
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [remindId, setRemindId] = useState<number | null>(null)

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    const form = new FormData(event.currentTarget)
    const scheduledFor = String(form.get('scheduledFor') || '')
    const clientId = Number(form.get('clientId'))
    const clientName = clients.find((client) => client.id === clientId)?.displayName || 'client'
    const response = await fetch('/api/studio/appointments', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId,
        scheduledFor,
        plannedStyle: form.get('plannedStyle'),
        estimatedMinutes: Number(form.get('estimatedMinutes') || 0) || undefined,
        notes: form.get('notes'),
      }),
    })
    const data = await response.json()
    setPending(false)
    setMessage(response.ok ? 'Appointment saved.' : data.error || 'Could not save appointment.')
    if (response.ok) {
      showToast(`Appointment scheduled for ${formatDateTime(scheduledFor)} · ${clientName}`)
      event.currentTarget.reset()
      router.refresh()
    }
  }

  async function remind(id: number, clientName: string) {
    if (remindId) return
    setRemindId(id)
    const response = await fetch(`/api/studio/appointments/${id}/remind`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    setRemindId(null)
    setMessage(response.ok ? `Reminder ${data.status}` : data.error || 'Could not send reminder.')
    if (response.ok) showToast(`Reminder text sent to ${clientName}`)
    router.refresh()
  }

  return (
    <div className="stack">
      <form className="panel stack" onSubmit={onCreate}>
        <h2>Schedule appointment</h2>
        <div className="field">
          <label htmlFor="clientId">Client</label>
          <select id="clientId" name="clientId" required>
            <option value="">Select a client</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.displayName}
              </option>
            ))}
          </select>
        </div>
        <div className="field date-field">
          <label htmlFor="scheduledFor">Date and time</label>
          <input
            id="scheduledFor"
            className="native-date-input"
            name="scheduledFor"
            type="datetime-local"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="plannedStyle">Planned style</label>
          <input id="plannedStyle" name="plannedStyle" enterKeyHint="next" />
        </div>
        <div className="field">
          <label htmlFor="estimatedMinutes">Estimated minutes</label>
          <input id="estimatedMinutes" name="estimatedMinutes" type="number" inputMode="numeric" min={1} enterKeyHint="next" />
        </div>
        <div className="field">
          <label htmlFor="notes">Notes</label>
          <textarea id="notes" name="notes" rows={3} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? 'Saving...' : 'Save appointment'}
        </button>
      </form>
      {message ? <p className="notice">{message}</p> : null}
      {!appointments.length ? (
        <EmptyState title="No appointments yet" body="Schedule a set to start sending reminder texts." />
      ) : null}
      {appointments.map((appointment) => {
        const historical = isHistoricalAppointment(appointment)
        return (
          <article className="panel stack" key={appointment.id}>
            <h3>
              {appointment.clientName} · {appointment.plannedStyle || 'Open style'}
            </h3>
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
            <p className="status-badge">
              {appointment.reminderSentAt
                ? `Reminder sent ${formatDateTime(appointment.reminderSentAt)}`
                : 'No reminder yet'}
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
            <button
              className="btn btn-primary"
              type="button"
              disabled={remindId === appointment.id}
              onClick={() => remind(appointment.id, appointment.clientName)}
            >
              {remindId === appointment.id ? 'Sending...' : 'Send reminder SMS'}
            </button>
          </article>
        )
      })}
    </div>
  )
}
