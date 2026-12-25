'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EmptyState } from './EmptyState'
import { formatDateTime } from '@/lib/analytics'

export type ClientOption = { id: number; displayName: string }
export type AppointmentRow = {
  id: number
  scheduledFor: string
  plannedStyle?: string | null
  status: string
  reminderSentAt?: string | null
  clientName: string
}

export function AppointmentsManager({
  clients,
  appointments,
}: {
  clients: ClientOption[]
  appointments: AppointmentRow[]
}) {
  const router = useRouter()
  const [message, setMessage] = useState('')

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/studio/appointments', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: Number(form.get('clientId')),
        scheduledFor: form.get('scheduledFor'),
        plannedStyle: form.get('plannedStyle'),
        estimatedMinutes: Number(form.get('estimatedMinutes') || 0) || undefined,
        notes: form.get('notes'),
      }),
    })
    const data = await response.json()
    setMessage(response.ok ? 'Appointment saved.' : data.error || 'Could not save appointment.')
    if (response.ok) {
      event.currentTarget.reset()
      router.refresh()
    }
  }

  async function remind(id: number) {
    const response = await fetch(`/api/studio/appointments/${id}/remind`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    setMessage(response.ok ? `Reminder ${data.status}` : data.error || 'Could not send reminder.')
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
          <input id="plannedStyle" name="plannedStyle" />
        </div>
        <div className="field">
          <label htmlFor="estimatedMinutes">Estimated minutes</label>
          <input id="estimatedMinutes" name="estimatedMinutes" type="number" min={1} />
        </div>
        <div className="field">
          <label htmlFor="notes">Notes</label>
          <textarea id="notes" name="notes" rows={3} />
        </div>
        <button className="btn btn-primary" type="submit">
          Save appointment
        </button>
      </form>
      {message ? <p className="notice">{message}</p> : null}
      {!appointments.length ? (
        <EmptyState title="No appointments yet" body="Schedule a set to start sending reminder texts." />
      ) : null}
      {appointments.map((appointment) => (
        <article className="panel stack" key={appointment.id}>
          <h3>
            {appointment.clientName} · {appointment.plannedStyle || 'Open style'}
          </h3>
          <p className="meta">
            {formatDateTime(appointment.scheduledFor)} · {appointment.status}
          </p>
          <p className="meta">
            {appointment.reminderSentAt
              ? `Reminder sent ${formatDateTime(appointment.reminderSentAt)}`
              : 'No reminder yet'}
          </p>
          <button className="btn btn-primary" type="button" onClick={() => remind(appointment.id)}>
            Send reminder SMS
          </button>
        </article>
      ))}
    </div>
  )
}
