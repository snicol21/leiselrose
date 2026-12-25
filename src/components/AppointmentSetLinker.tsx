'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useToast } from './ToastProvider'
import { formatDate } from '@/lib/analytics'
import { groupLinkableSets, type LinkableSetOption, type LinkedSetSummary } from '@/lib/appointment-sets'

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
  const previousFocus = useRef<HTMLElement | null>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const grouped = useMemo(() => groupLinkableSets(sets, clientId, query), [sets, clientId, query])
  const visibleCount = grouped.unassigned.length + grouped.thisClient.length + grouped.otherClients.length

  useEffect(() => {
    if (!open) return
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
      previousFocus.current?.focus()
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
    router.refresh()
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
                onClick={() => void save(set.id)}
              >
                {set.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="set-picker-thumb" src={set.photoUrl} alt={set.photoAlt || set.title} />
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
            // eslint-disable-next-line @next/next/no-img-element
            <img className="set-picker-thumb" src={linkedSet.photoUrl} alt={linkedSet.photoAlt || linkedSet.title} />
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
          <button className="btn btn-primary" type="button" onClick={() => setOpen(true)}>
            {linkedSet ? 'Change set' : 'Link existing set'}
          </button>
          {linkedSet ? (
            <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => void save(null)}>
              Unlink
            </button>
          ) : null}
        </div>
      )}
      {error && !open ? <p className="error">{error}</p> : null}
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div className="share-sheet" role="presentation">
              <button
                className="share-sheet-backdrop"
                type="button"
                aria-label="Close set picker"
                onClick={() => setOpen(false)}
              />
              <div className="share-sheet-panel set-picker-panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
                <div className="share-sheet-head">
                  <div>
                    <p className="kicker">Appointment</p>
                    <h2 id={titleId}>{linkedSet ? 'Change set' : 'Link existing set'}</h2>
                    <p className="meta">Pick a finished set for {clientName}. Unassigned sets appear first.</p>
                  </div>
                  <button ref={closeRef} className="btn btn-ghost" type="button" onClick={() => setOpen(false)}>
                    Close
                  </button>
                </div>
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
                {error ? <p className="error">{error}</p> : null}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
