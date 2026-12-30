'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppointmentSetLinker } from './AppointmentSetLinker'
import { DisclosureChevron } from './DisclosureChevron'
import { SearchField } from './SearchField'
import { StudioDisclosure } from './StudioDisclosure'
import { usePresence } from './usePresence'
import { EmptyState } from './EmptyState'
import { DelayedLoading } from './DelayedLoading'
import { AppointmentCardSkeleton, FetchErrorState, SkeletonScreen } from './Skeleton'
import { TodayCircle } from './TodayCircle'
import { isSameLocalDay } from '@/lib/rose-draw'
import { useToast } from './ToastProvider'
import { formatDateTime } from '@/lib/analytics'
import { resolveListViewState } from '@/lib/list-view-state'
import { isHistoricalAppointment, type LinkableSetOption, type StudioAppointmentRecord } from '@/lib/appointment-sets'
import { reminderResultMessage } from '@/lib/sms-labels'
import { studioClientPickerLabel } from '@/lib/studio-client-flags'
import {
  appointmentMatchesQuery,
  groupAppointmentsByTime,
  reminderButtonLabel,
  toDatetimeLocalValue,
} from '@/lib/studio-appointments-ui'
import {
  saveChangesDisabled,
  studioAppointmentEditSnapshot,
  studioSnapshotsAreDirty,
  type StudioAppointmentEditDraft,
} from '@/lib/studio-edit-dirty'
import '@/app/(frontend)/studio-track-c.css'

export type ClientOption = { id: number; displayName: string; isAdmin?: boolean | null }

export function AppointmentsManager({
  clients,
  appointments,
  sets,
  loaded = true,
  loadError = null,
}: {
  clients: ClientOption[]
  appointments: StudioAppointmentRecord[]
  sets: LinkableSetOption[]
  loaded?: boolean
  loadError?: string | null
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [query, setQuery] = useState('')
  const [scheduleOpen, setScheduleOpen] = useState(!appointments.length)
  const { mounted: scheduleMounted } = usePresence(scheduleOpen)
  const visibleAppointments = useMemo(
    () => appointments.filter((appointment) => appointmentMatchesQuery(appointment, query)),
    [appointments, query],
  )
  const grouped = useMemo(() => groupAppointmentsByTime(visibleAppointments), [visibleAppointments])
  const view = resolveListViewState({ loaded, error: loadError, count: appointments.length })
  const searchEmpty = Boolean(appointments.length && query.trim() && !visibleAppointments.length)

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    const scheduledFor = String(form.get('scheduledFor') || '')
    const clientId = Number(form.get('clientId'))
    const clientName = clients.find((client) => client.id === clientId)?.displayName || 'client'
    setSaving(true)
    setError('')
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
    setSaving(false)
    if (!response.ok) {
      setError(data.error || 'Could not save appointment.')
      setMessage('')
      return
    }
    setMessage('Appointment saved.')
    showToast(`Appointment scheduled for ${formatDateTime(scheduledFor)} · ${clientName}`)
    formEl.reset()
    setScheduleOpen(false)
    router.refresh()
  }

  return (
    <div className="stack">
      <div className="studio-list-toolbar">
        <SearchField
          id="appointment-search"
          label="Search appointments"
          placeholder="Search client, style, or notes..."
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button
          className={`btn studio-create-cta disclosure-toggle${scheduleOpen ? ' btn-ghost is-open' : ' btn-primary'}`}
          type="button"
          aria-expanded={scheduleOpen}
          aria-controls="studio-schedule-appointment"
          onClick={() => setScheduleOpen((open) => !open)}
        >
          {scheduleOpen ? 'Hide add appointment' : '+ Add appointment'}
          <DisclosureChevron />
        </button>
      </div>
      {scheduleMounted ? (
      <StudioDisclosure open={scheduleOpen}>
        <form id="studio-schedule-appointment" className="panel stack" onSubmit={onCreate}>
          <h2>Add appointment</h2>
          <div className="field">
            <label htmlFor="clientId">Client</label>
            <select id="clientId" name="clientId" required>
              <option value="">Select a client</option>
              {clients.map((client) => (
                <option key={client.id} value={client.id}>
                  {studioClientPickerLabel(client)}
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
          <button className="btn btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save appointment'}
          </button>
        </form>
      </StudioDisclosure>
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="notice" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}
      {view === 'loading' ? (
        <DelayedLoading active>
          <SkeletonScreen label="Loading appointments">
            <AppointmentCardSkeleton />
            <AppointmentCardSkeleton />
          </SkeletonScreen>
        </DelayedLoading>
      ) : null}
      {view === 'error' ? (
        <FetchErrorState
          title="Could not load appointments"
          body={loadError || 'Give it another try in a moment.'}
        />
      ) : null}
      {view === 'empty' ? (
        <EmptyState title="No appointments yet" body="Add an appointment to start sending reminder texts." />
      ) : null}
      {searchEmpty ? (
        <EmptyState title="No appointments match that search" body="Try a client name, planned style, or note." />
      ) : null}
      {grouped.upcoming.length ? (
        <section className="appointment-group">
          <h2>Upcoming</h2>
          {grouped.upcoming.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              sets={sets}
              onMessage={setMessage}
              onError={setError}
            />
          ))}
        </section>
      ) : appointments.length && !searchEmpty ? (
        <p className="meta">No upcoming appointments.</p>
      ) : null}
      {grouped.past.length ? (
        <section className="appointment-group">
          <h2>Past</h2>
          {grouped.past.map((appointment) => (
            <AppointmentCard
              key={appointment.id}
              appointment={appointment}
              sets={sets}
              onMessage={setMessage}
              onError={setError}
            />
          ))}
        </section>
      ) : null}
    </div>
  )
}

function AppointmentCard({
  appointment,
  sets,
  onMessage,
  onError,
}: {
  appointment: StudioAppointmentRecord
  sets: LinkableSetOption[]
  onMessage: (value: string) => void
  onError: (value: string) => void
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const historical = isHistoricalAppointment(appointment)
  const canceled = appointment.status === 'canceled'
  const canRemind = !canceled && !historical
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const { mounted: rescheduleMounted } = usePresence(rescheduleOpen && !canceled)
  const [cancelConfirm, setCancelConfirm] = useState(false)
  const [remindConfirm, setRemindConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [sending, setSending] = useState(false)
  const [cardMessage, setCardMessage] = useState('')
  const appointmentBaseline = appointmentEditDraftFromRecord(appointment)
  const [draft, setDraft] = useState(appointmentBaseline)
  const dirty = studioSnapshotsAreDirty(
    studioAppointmentEditSnapshot(appointmentBaseline),
    studioAppointmentEditSnapshot(draft),
  )

  async function patchAppointment(body: Record<string, unknown>, success: string) {
    const response = await fetch(`/api/studio/appointments/${appointment.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      onError(data.error || 'Could not update appointment.')
      onMessage('')
      return false
    }
    onError('')
    onMessage(success)
    setCardMessage(success)
    showToast(success)
    router.refresh()
    return true
  }

  async function remind() {
    if (sending) return
    setSending(true)
    onError('')
    const response = await fetch(`/api/studio/appointments/${appointment.id}/remind`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json().catch(() => ({}))
    setSending(false)
    setRemindConfirm(false)
    if (!response.ok) {
      onError(data.error || 'Could not send reminder.')
      onMessage('')
      return
    }
    const result = data.message || reminderResultMessage(data.status, appointment.clientName, data.error)
    onMessage(result)
    setCardMessage(result)
    showToast(result)
    router.refresh()
  }

  return (
    <article className="panel stack appointment-card">
      <h3>
        {appointment.clientName} · {appointment.plannedStyle || 'Open style'}
      </h3>
      <p className="status-badge">
        {appointment.status === 'completed'
          ? 'Completed'
          : canceled
            ? 'Canceled'
            : historical
              ? 'Past appointment'
              : 'Scheduled'}
        {' · '}
        <span className="today-circle-wrap">
          {formatDateTime(appointment.scheduledFor)}
          {isSameLocalDay(appointment.scheduledFor) ? <TodayCircle /> : null}
        </span>
      </p>
      {canceled || historical ? null : (
        <p className="status-badge">
          {appointment.reminderSentAt
            ? `Reminder recorded ${formatDateTime(appointment.reminderSentAt)}`
            : 'No reminder yet'}
        </p>
      )}
      {appointment.notes ? <p className="meta">{appointment.notes}</p> : null}
      {canceled ? (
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
      {canceled ? null : (
        <div className="chip-row">
          <button
            className={`btn btn-ghost disclosure-toggle${rescheduleOpen ? ' is-open' : ''}`}
            type="button"
            disabled={saving || canceling}
            aria-expanded={rescheduleOpen}
            onClick={() => {
              setCancelConfirm(false)
              setRemindConfirm(false)
              setRescheduleOpen((open) => {
                const next = !open
                if (next) setDraft(appointmentEditDraftFromRecord(appointment))
                return next
              })
            }}
          >
            {rescheduleOpen ? 'Hide reschedule' : 'Reschedule'}
            <DisclosureChevron />
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={saving || canceling}
            onClick={() => {
              setRescheduleOpen(false)
              setRemindConfirm(false)
              setCancelConfirm(true)
            }}
          >
            Cancel appointment
          </button>
        </div>
      )}
      {rescheduleMounted ? (
      <StudioDisclosure open={rescheduleOpen && !canceled}>
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault()
            if (saveChangesDisabled(dirty, saving)) return
            setSaving(true)
            const ok = await patchAppointment(
              {
                scheduledFor: draft.scheduledFor,
                plannedStyle: draft.plannedStyle,
                notes: draft.notes,
              },
              'Appointment updated.',
            )
            setSaving(false)
            if (ok) setRescheduleOpen(false)
          }}
        >
          <div className="field date-field">
            <label htmlFor={`reschedule-${appointment.id}`}>Date and time</label>
            <input
              id={`reschedule-${appointment.id}`}
              className="native-date-input"
              name="scheduledFor"
              type="datetime-local"
              required
              value={draft.scheduledFor}
              onChange={(event) => setDraft((current) => ({ ...current, scheduledFor: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor={`style-${appointment.id}`}>Planned style</label>
            <input
              id={`style-${appointment.id}`}
              name="plannedStyle"
              value={draft.plannedStyle}
              onChange={(event) => setDraft((current) => ({ ...current, plannedStyle: event.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor={`notes-${appointment.id}`}>Notes</label>
            <textarea
              id={`notes-${appointment.id}`}
              name="notes"
              rows={3}
              value={draft.notes}
              onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
            />
          </div>
          <button className="btn btn-primary" type="submit" disabled={saveChangesDisabled(dirty, saving)}>
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </form>
      </StudioDisclosure>
      ) : null}
      {cancelConfirm && !canceled ? (
        <div className="inline-confirm">
          <p>
            Cancel {appointment.clientName}&apos;s appointment on {formatDateTime(appointment.scheduledFor)}?
          </p>
          <div className="chip-row">
            <button
              className="btn btn-danger"
              type="button"
              disabled={canceling}
              onClick={async () => {
                setCanceling(true)
                const ok = await patchAppointment({ status: 'canceled' }, 'Appointment canceled.')
                setCanceling(false)
                if (ok) setCancelConfirm(false)
              }}
            >
              {canceling ? 'Saving...' : 'Cancel appointment'}
            </button>
            <button className="btn btn-ghost" type="button" disabled={canceling} onClick={() => setCancelConfirm(false)}>
              Keep appointment
            </button>
          </div>
        </div>
      ) : null}
      {cardMessage ? (
        <p className="notice" role="status" aria-live="polite">
          {cardMessage}
        </p>
      ) : null}
      {!canRemind ? null : remindConfirm ? (
        <div className="inline-confirm">
          <p>
            Send a reminder text to {appointment.clientName} for {formatDateTime(appointment.scheduledFor)}?
          </p>
          <div className="chip-row">
            <button className="btn btn-primary" type="button" disabled={sending} onClick={() => void remind()}>
              {sending ? 'Sending...' : reminderButtonLabel(appointment.reminderSentAt)}
            </button>
            <button className="btn btn-ghost" type="button" disabled={sending} onClick={() => setRemindConfirm(false)}>
              Not now
            </button>
          </div>
        </div>
      ) : (
        <button
          className="btn btn-ghost"
          type="button"
          disabled={sending}
          onClick={() => {
            setRescheduleOpen(false)
            setCancelConfirm(false)
            setRemindConfirm(true)
          }}
        >
          {sending ? 'Sending...' : reminderButtonLabel(appointment.reminderSentAt)}
        </button>
      )}
    </article>
  )
}

function appointmentEditDraftFromRecord(appointment: StudioAppointmentRecord): StudioAppointmentEditDraft {
  return {
    scheduledFor: toDatetimeLocalValue(appointment.scheduledFor),
    plannedStyle: appointment.plannedStyle || '',
    notes: appointment.notes || '',
  }
}
