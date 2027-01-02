'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AppointmentSetLinker } from './AppointmentSetLinker'
import { AppointmentSwipe, type AppointmentSwipeAction } from './AppointmentSwipe'
import { BottomSheet } from './BottomSheet'
import { DisclosureChevron } from './DisclosureChevron'
import { SearchField } from './SearchField'
import { StudioDisclosure } from './StudioDisclosure'
import { usePresence } from './usePresence'
import { EmptyState } from './EmptyState'
import { DelayedLoading } from './DelayedLoading'
import { FetchErrorState, SkeletonScreen, StudioAppointmentCardSkeleton } from './Skeleton'
import { TodayCircle } from './TodayCircle'
import { isSameLocalDay } from '@/lib/rose-draw'
import { useToast } from './ToastProvider'
import { formatDateTime } from '@/lib/analytics'
import { resolveListViewState } from '@/lib/list-view-state'
import { isHistoricalAppointment, type LinkableSetOption, type StudioAppointmentRecord } from '@/lib/appointment-set-options'
import {
  appointmentReminderStatusLine,
  showManualReminderButton,
} from '@/lib/appointment-reminders'
import { reminderResultMessage } from '@/lib/sms-labels'
import { studioClientPickerLabel } from '@/lib/studio-client-flags'
import {
  appointmentMatchesQuery,
  appointmentRelativeDayLabel,
  formatAppointmentHeadline,
  groupAppointmentsByLocalDay,
  groupAppointmentsByTime,
  studioClientHistoryHref,
  toDatetimeLocalValue,
} from '@/lib/studio-appointments-ui'
import {
  saveChangesDisabled,
  studioAppointmentEditSnapshot,
  studioSnapshotsAreDirty,
  type StudioAppointmentEditDraft,
} from '@/lib/studio-edit-dirty'
import { STUDIO_UNDO_MS } from '@/lib/studio-quick-action'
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
  const [pastOpen, setPastOpen] = useState(false)
  const { mounted: scheduleMounted } = usePresence(scheduleOpen)
  const visibleAppointments = useMemo(
    () => appointments.filter((appointment) => appointmentMatchesQuery(appointment, query)),
    [appointments, query],
  )
  const grouped = useMemo(() => groupAppointmentsByTime(visibleAppointments), [visibleAppointments])
  const upcomingDays = useMemo(() => groupAppointmentsByLocalDay(grouped.upcoming), [grouped.upcoming])
  const view = resolveListViewState({ loaded, error: loadError, count: appointments.length })
  const searchEmpty = Boolean(appointments.length && query.trim() && !visibleAppointments.length)
  const pastVisible = pastOpen || Boolean(query.trim())
  const { mounted: pastMounted } = usePresence(pastVisible && grouped.past.length > 0)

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
            <StudioAppointmentCardSkeleton />
            <StudioAppointmentCardSkeleton />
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
          {upcomingDays.map((day) => (
            <div className="appointment-day" key={day.key}>
              <h3 className="appointment-day-label">{day.label}</h3>
              {day.appointments.map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  sets={sets}
                  onMessage={setMessage}
                  onError={setError}
                />
              ))}
            </div>
          ))}
        </section>
      ) : appointments.length && !searchEmpty ? (
        <p className="meta">No upcoming appointments.</p>
      ) : null}
      {grouped.past.length ? (
        <section className="appointment-group">
          <button
            className={`btn btn-ghost disclosure-toggle appointment-past-toggle${pastVisible ? ' is-open' : ''}`}
            type="button"
            aria-expanded={pastVisible}
            aria-controls="studio-past-appointments"
            onClick={() => setPastOpen((open) => !open)}
          >
            Past
            <DisclosureChevron />
          </button>
          {pastMounted ? (
            <StudioDisclosure open={pastVisible}>
              <div id="studio-past-appointments" className="appointment-day">
                {grouped.past.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    sets={sets}
                    onMessage={setMessage}
                    onError={setError}
                  />
                ))}
              </div>
            </StudioDisclosure>
          ) : null}
        </section>
      ) : null}
    </div>
  )
}

function appointmentCardStatusLine(
  appointment: StudioAppointmentRecord,
  reminderLine: string | null,
): string | null {
  if (appointment.status === 'canceled') return 'Canceled'
  if (appointment.status === 'completed') return 'Completed'
  if (reminderLine) return reminderLine
  if (isHistoricalAppointment(appointment)) return 'Past appointment'
  return null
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
  const editButtonRef = useRef<HTMLButtonElement>(null)
  const historical = isHistoricalAppointment(appointment)
  const canceled = appointment.status === 'canceled'
  const reminderLine = appointmentReminderStatusLine(appointment)
  const statusLine = appointmentCardStatusLine(appointment, reminderLine)
  const canRemind = showManualReminderButton(appointment)
  const canComplete = appointment.status === 'scheduled'
  const canLinkSet = historical && !canceled && !appointment.nailSet
  const canEdit = !canceled
  const [editOpen, setEditOpen] = useState(false)
  const [cancelConfirm, setCancelConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [canceling, setCanceling] = useState(false)
  const [sending, setSending] = useState(false)
  const [pendingKind, setPendingKind] = useState<'remind' | 'complete' | null>(null)
  const [cardMessage, setCardMessage] = useState('')
  const appointmentBaseline = appointmentEditDraftFromRecord(appointment)
  const [draft, setDraft] = useState(appointmentBaseline)
  const dirty = studioSnapshotsAreDirty(
    studioAppointmentEditSnapshot(appointmentBaseline),
    studioAppointmentEditSnapshot(draft),
  )
  const headline = formatAppointmentHeadline(appointment.scheduledFor)
  const relativeDay = appointmentRelativeDayLabel(appointment.scheduledFor)
  const plannedStyle = appointment.plannedStyle || 'Open style'
  const historyHref = studioClientHistoryHref(appointment.clientId)

  function closeEdit() {
    setEditOpen(false)
    setCancelConfirm(false)
    window.requestAnimationFrame(() => {
      editButtonRef.current?.focus({ preventScroll: true })
    })
  }

  function openEdit() {
    setCancelConfirm(false)
    setDraft(appointmentEditDraftFromRecord(appointment))
    setEditOpen(true)
  }

  function undoPending() {
    setPendingKind(null)
    setSending(false)
  }

  function queueQuickAction(kind: 'remind' | 'complete') {
    setPendingKind(kind)
    setEditOpen(false)
    const message = kind === 'remind' ? 'Reminder will send.' : 'Appointment will be marked done.'
    showToast(message, {
      action: { label: 'Undo', onClick: undoPending },
      durationMs: STUDIO_UNDO_MS,
    })
  }

  useEffect(() => {
    if (!pendingKind) return
    const kind = pendingKind
    const handle = window.setTimeout(() => {
      setPendingKind(null)
      void (async () => {
        if (kind === 'remind') {
          setSending(true)
          onError('')
          const response = await fetch(`/api/studio/appointments/${appointment.id}/remind`, {
            method: 'POST',
            credentials: 'include',
          })
          const data = await response.json().catch(() => ({}))
          setSending(false)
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
          return
        }
        const response = await fetch(`/api/studio/appointments/${appointment.id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'completed' }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) {
          onError(data.error || 'Could not update appointment.')
          onMessage('')
          return
        }
        onError('')
        onMessage('Appointment marked done.')
        setCardMessage('Appointment marked done.')
        showToast('Appointment marked done.')
        router.refresh()
      })()
    }, STUDIO_UNDO_MS)
    return () => window.clearTimeout(handle)
  }, [pendingKind, appointment.id, appointment.clientName, onError, onMessage, router, showToast])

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

  const swipeActions: AppointmentSwipeAction[] = []
  if (!pendingKind && canRemind) {
    swipeActions.push({
      key: 'remind',
      label: 'Send reminder',
      tone: 'primary',
      onSelect: () => queueQuickAction('remind'),
    })
  }
  if (!pendingKind && canComplete) {
    swipeActions.push({
      key: 'complete',
      label: 'Mark done',
      tone: 'done',
      onSelect: () => queueQuickAction('complete'),
    })
  }

  return (
    <AppointmentSwipe actions={swipeActions}>
    <article className="panel stack appointment-card" data-appointment-id={appointment.id}>
      <h3 className="appointment-when today-circle-wrap">
        {relativeDay ? <span className="appointment-relative">{relativeDay}</span> : null}
        <span>{headline}</span>
        {isSameLocalDay(appointment.scheduledFor) ? <TodayCircle /> : null}
      </h3>
      <p className="appointment-who">
        {historyHref ? (
          <Link
            className="appointment-client appointment-client-link"
            href={historyHref}
            onClick={(event) => event.stopPropagation()}
          >
            {appointment.clientName}
          </Link>
        ) : (
          <span className="appointment-client">{appointment.clientName}</span>
        )}
        <span className="appointment-style">{plannedStyle}</span>
      </p>
      {statusLine ? <p className="status-badge">{statusLine}</p> : null}
      {appointment.notes ? <p className="meta">{appointment.notes}</p> : null}
      {canceled ? (
        <p className="meta">Canceled appointments stay unlinked from nail sets.</p>
      ) : appointment.nailSet ? (
        <AppointmentSetLinker
          appointmentId={appointment.id}
          clientId={appointment.clientId}
          clientName={appointment.clientName}
          linkedSet={appointment.nailSet}
          sets={sets}
          surface="summary"
        />
      ) : null}
      {cardMessage ? (
        <p className="notice" role="status" aria-live="polite">
          {cardMessage}
        </p>
      ) : null}
      {pendingKind ? (
        <p className="meta">{pendingKind === 'remind' ? 'Reminder waiting to send.' : 'Marking this appointment done.'}</p>
      ) : canRemind || canLinkSet || canEdit ? (
        <div className="appointment-card-actions">
          {canRemind ? (
            <button
              className="btn btn-primary"
              type="button"
              disabled={sending}
              onClick={() => queueQuickAction('remind')}
            >
              {sending ? 'Sending...' : 'Send reminder'}
            </button>
          ) : canLinkSet ? (
            <AppointmentSetLinker
              appointmentId={appointment.id}
              clientId={appointment.clientId}
              clientName={appointment.clientName}
              linkedSet={appointment.nailSet}
              sets={sets}
              surface="trigger"
              triggerLabel="Link set"
              triggerClassName="btn btn-primary"
            />
          ) : null}
          {canEdit ? (
            <button
              ref={editButtonRef}
              className="btn btn-ghost"
              type="button"
              aria-label={`Edit ${appointment.clientName} appointment`}
              onClick={openEdit}
            >
              Edit
            </button>
          ) : null}
        </div>
      ) : null}
      {canEdit ? (
        <BottomSheet
          open={editOpen}
          onClose={closeEdit}
          kicker="Appointment"
          title="Edit appointment"
          subtitle={`${appointment.clientName} · ${plannedStyle}`}
          closeLabel="Close edit appointment"
        >
          {historyHref ? (
            <Link className="appointment-history-link" href={historyHref}>
              Client history
            </Link>
          ) : (
            <p className="appointment-client">{appointment.clientName}</p>
          )}
          <form
            id={`appointment-edit-${appointment.id}`}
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
              if (ok) closeEdit()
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
          <AppointmentSetLinker
            appointmentId={appointment.id}
            clientId={appointment.clientId}
            clientName={appointment.clientName}
            linkedSet={appointment.nailSet}
            sets={sets}
            surface="sheet"
          />
          {canComplete ? (
            <button
              className="btn btn-ghost"
              type="button"
              disabled={saving || canceling || Boolean(pendingKind)}
              onClick={() => {
                closeEdit()
                queueQuickAction('complete')
              }}
            >
              Mark done
            </button>
          ) : null}
          <div className="appointment-edit-danger">
            {cancelConfirm ? (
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
                      if (ok) closeEdit()
                    }}
                  >
                    {canceling ? 'Saving...' : 'Cancel appointment'}
                  </button>
                  <button className="btn btn-ghost" type="button" disabled={canceling} onClick={() => setCancelConfirm(false)}>
                    Keep appointment
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="btn btn-ghost"
                type="button"
                disabled={saving || canceling}
                onClick={() => setCancelConfirm(true)}
              >
                Cancel appointment
              </button>
            )}
          </div>
        </BottomSheet>
      ) : null}
    </article>
    </AppointmentSwipe>
  )
}

function appointmentEditDraftFromRecord(appointment: StudioAppointmentRecord): StudioAppointmentEditDraft {
  return {
    scheduledFor: toDatetimeLocalValue(appointment.scheduledFor),
    plannedStyle: appointment.plannedStyle || '',
    notes: appointment.notes || '',
  }
}
