'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useToast } from './ToastProvider'
import { useDialogFocus } from './useDialogFocus'
import { formatDate } from '@/lib/analytics'
import { isVideoMedia } from '@/lib/media'
import { groupLinkableSets, type LinkableSetOption, type LinkedSetSummary } from '@/lib/appointment-sets'
import '@/app/(frontend)/studio-track-c.css'

function setNeedsMoveConfirm(
  set: LinkableSetOption,
  clientId: number,
  appointmentId: number,
): boolean {
  const assignedElsewhere = set.clientId != null && set.clientId !== clientId
  const linkedElsewhere = set.appointmentId != null && set.appointmentId !== appointmentId
  return assignedElsewhere || linkedElsewhere
}

function moveConfirmCopy(set: LinkableSetOption, clientName: string): string {
  const from = set.clientName || set.linkedAppointmentLabel || 'another client'
  return `This moves ${set.title} from ${from} to ${clientName}. Link anyway?`
}

export function AppointmentSetLinker({
  appointmentId,
  clientId,
  clientName,
  linkedSet,
  sets,
  disabled = false,
}: {
  appointmentId: number
  clientId: number
  clientName: string
  linkedSet: LinkedSetSummary | null
  sets: LinkableSetOption[]
  disabled?: boolean
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const titleId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [pendingSet, setPendingSet] = useState<LinkableSetOption | null>(null)
  const [unlinkConfirm, setUnlinkConfirm] = useState(false)
  const grouped = useMemo(() => groupLinkableSets(sets, clientId, query), [sets, clientId, query])
  const visibleCount = grouped.unassigned.length + grouped.thisClient.length + grouped.otherClients.length

  useDialogFocus(open, closeRef, panelRef)

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setPendingSet(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  async function save(nailSetId: number | null) {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/appointments/${appointmentId}/set`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nailSetId }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not update the linked set.')
      return
    }
    const nextTitle = data.appointment?.nailSet?.title
    showToast(
      nailSetId
        ? `Linked ${nextTitle || 'set'} to ${clientName}`
        : `Unlinked set from ${clientName}`,
    )
    setOpen(false)
    setQuery('')
    setPendingSet(null)
    setUnlinkConfirm(false)
    router.refresh()
  }

  function chooseSet(set: LinkableSetOption) {
    if (pending) return
    if (linkedSet?.id === set.id) {
      setOpen(false)
      setPendingSet(null)
      return
    }
    if (setNeedsMoveConfirm(set, clientId, appointmentId)) {
      setPendingSet(set)
      return
    }
    void save(set.id)
  }

  function renderGroup(title: string, rows: LinkableSetOption[]) {
    if (!rows.length) return null
    return (
      <section className="set-picker-group">
        <h3>{title}</h3>
        <div className="set-picker-list">
          {rows.map((set) => {
            const assignedElsewhere = set.clientId != null && set.clientId !== clientId
            const linkedElsewhere = set.appointmentId != null && set.appointmentId !== appointmentId
            const currentlyLinked = linkedSet?.id === set.id
            return (
              <button
                className={`set-picker-option${currentlyLinked ? ' is-current' : ''}`}
                type="button"
                key={set.id}
                disabled={pending}
                onClick={() => chooseSet(set)}
              >
                {set.photoUrl ? (
                  isVideoMedia({ url: set.photoUrl }) ? (
                    <video
                      className="set-picker-thumb"
                      src={set.photoUrl}
                      muted
                      loop
                      playsInline
                      autoPlay
                      preload="metadata"
                      aria-label={set.photoAlt || set.title}
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="set-picker-thumb" src={set.photoUrl} alt={set.photoAlt || set.title} />
                  )
                ) : (
                  <span className="set-picker-thumb" aria-hidden="true" />
                )}
                <span className="set-picker-copy">
                  <strong>{set.title}</strong>
                  <span className="meta">
                    {[set.clientName || 'Unassigned', formatDate(set.completedAt)].filter(Boolean).join(' · ')}
                  </span>
                  {set.notes ? <span className="meta">{set.notes}</span> : null}
                  {currentlyLinked ? <span className="tag is-highlight">Currently linked</span> : null}
                  {assignedElsewhere ? (
                    <span className="tag">Assigned to {set.clientName || 'another client'}</span>
                  ) : null}
                  {linkedElsewhere ? (
                    <span className="tag">Linked to {set.linkedAppointmentLabel || 'another appointment'}</span>
                  ) : null}
                </span>
              </button>
            )
          })}
        </div>
      </section>
    )
  }

  return (
    <div className="appointment-set-link stack">
      {linkedSet ? (
        <div className="linked-set-row">
          {linkedSet.photoUrl ? (
            isVideoMedia({ url: linkedSet.photoUrl }) ? (
              <video
                className="set-picker-thumb"
                src={linkedSet.photoUrl}
                muted
                loop
                playsInline
                autoPlay
                preload="metadata"
                aria-label={linkedSet.photoAlt || linkedSet.title}
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="set-picker-thumb" src={linkedSet.photoUrl} alt={linkedSet.photoAlt || linkedSet.title} />
            )
          ) : (
            <span className="set-picker-thumb" aria-hidden="true" />
          )}
          <div>
            <p className="meta">Linked set</p>
            <p>
              <strong>{linkedSet.title}</strong>
            </p>
            <p className="meta">{formatDate(linkedSet.completedAt)}</p>
          </div>
        </div>
      ) : (
        <p className="meta">No nail set linked yet.</p>
      )}
      {disabled ? null : (
        <div className="chip-row">
          <button
            className="btn btn-ghost"
            type="button"
            disabled={pending}
            onClick={() => {
              setUnlinkConfirm(false)
              setPendingSet(null)
              setOpen(true)
            }}
          >
            {linkedSet ? 'Change set' : 'Link existing set'}
          </button>
          {linkedSet && !unlinkConfirm ? (
            <button
              className="btn btn-ghost"
              type="button"
              disabled={pending}
              onClick={() => setUnlinkConfirm(true)}
            >
              Unlink
            </button>
          ) : null}
        </div>
      )}
      {linkedSet && unlinkConfirm ? (
        <div className="inline-confirm">
          <p>
            Unlink {linkedSet.title} from {clientName}?
          </p>
          <div className="chip-row">
            <button className="btn btn-primary" type="button" disabled={pending} onClick={() => void save(null)}>
              {pending ? 'Saving...' : 'Unlink set'}
            </button>
            <button
              className="btn btn-ghost"
              type="button"
              disabled={pending}
              onClick={() => setUnlinkConfirm(false)}
            >
              Keep linked
            </button>
          </div>
        </div>
      ) : null}
      {error && !open ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div className="share-sheet" role="presentation">
              <button
                className="share-sheet-backdrop"
                type="button"
                aria-label="Close set picker"
                onClick={() => {
                  setOpen(false)
                  setPendingSet(null)
                }}
              />
              <div
                ref={panelRef}
                className="share-sheet-panel set-picker-panel"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
              >
                <div className="share-sheet-head">
                  <div>
                    <p className="kicker">Appointment</p>
                    <h2 id={titleId}>{linkedSet ? 'Change set' : 'Link existing set'}</h2>
                    <p className="meta">Pick a finished set for {clientName}. Unassigned sets appear first.</p>
                  </div>
                  <button
                    ref={closeRef}
                    className="btn btn-ghost"
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      setPendingSet(null)
                    }}
                  >
                    Close
                  </button>
                </div>
                {pendingSet ? (
                  <div className="inline-confirm">
                    <p>{moveConfirmCopy(pendingSet, clientName)}</p>
                    <div className="chip-row">
                      <button
                        className="btn btn-primary"
                        type="button"
                        disabled={pending}
                        onClick={() => void save(pendingSet.id)}
                      >
                        {pending ? 'Saving...' : 'Link anyway'}
                      </button>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        disabled={pending}
                        onClick={() => setPendingSet(null)}
                      >
                        Keep current assignment
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="field">
                  <label htmlFor={`set-picker-search-${appointmentId}`}>Search sets</label>
                  <input
                    id={`set-picker-search-${appointmentId}`}
                    className="search"
                    type="search"
                    placeholder="Title, date, notes..."
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
                <p className="meta">
                  {visibleCount} of {sets.length} sets
                </p>
                {renderGroup('Unassigned sets', grouped.unassigned)}
                {renderGroup(`Sets for ${clientName}`, grouped.thisClient)}
                {renderGroup('Assigned to another client', grouped.otherClients)}
                {!visibleCount ? <p className="meta">No sets match that search.</p> : null}
                {error ? (
                  <p className="error" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
