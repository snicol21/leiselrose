'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { SearchField } from './SearchField'
import { SetMedia } from './SetMedia'
import { useToast } from './ToastProvider'
import { useDialogFocus } from './useDialogFocus'
import { useOverlayScrollLock } from './useOverlayScrollLock'
import { usePresence } from './usePresence'
import { presenceClassName } from '@/lib/surface-transition'
import { formatDate } from '@/lib/analytics'
import { groupLinkableSets, type LinkableSetOption, type LinkedSetSummary } from '@/lib/appointment-set-options'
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
  surface = 'default',
  triggerLabel,
  triggerClassName = 'btn btn-ghost',
}: {
  appointmentId: number
  clientId: number
  clientName: string
  linkedSet: LinkedSetSummary | null
  sets: LinkableSetOption[]
  disabled?: boolean
  surface?: 'default' | 'summary' | 'sheet' | 'trigger'
  triggerLabel?: string
  triggerClassName?: string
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
  const { mounted: pickerMounted, exiting: pickerExiting } = usePresence(open)
  const grouped = useMemo(() => groupLinkableSets(sets, clientId, query), [sets, clientId, query])
  const visibleCount = grouped.unassigned.length + grouped.thisClient.length + grouped.otherClients.length

  useDialogFocus(open, closeRef, panelRef)

  useOverlayScrollLock(open)

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setPendingSet(null)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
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
      if (response.status === 409) router.refresh()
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
                  <SetMedia
                    media={{
                      url: set.photoUrl,
                      alt: set.photoAlt || set.title,
                      blurDataURL: set.photoBlurDataURL,
                      dominantColor: set.photoDominantColor,
                    }}
                    className="set-picker-thumb"
                    alt={set.photoAlt || set.title}
                    compactBadge
                    display="thumb"
                    loading="lazy"
                  />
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

  const linkedSummary = linkedSet ? (
    <div className="linked-set-row">
      {linkedSet.photoUrl ? (
        <SetMedia
          media={{
            url: linkedSet.photoUrl,
            alt: linkedSet.photoAlt || linkedSet.title,
            blurDataURL: linkedSet.photoBlurDataURL,
            dominantColor: linkedSet.photoDominantColor,
          }}
          className="set-picker-thumb"
          alt={linkedSet.photoAlt || linkedSet.title}
          compactBadge
          display="thumb"
          loading="lazy"
        />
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
  ) : surface === 'summary' ? null : (
    <p className="meta">No nail set linked yet.</p>
  )

  const openPicker = () => {
    setUnlinkConfirm(false)
    setPendingSet(null)
    setOpen(true)
  }

  const pickerLabel = triggerLabel || (linkedSet ? 'Change set' : 'Link existing set')

  if (surface === 'summary') return linkedSummary

  return (
    <div className={surface === 'trigger' ? 'appointment-set-link' : 'appointment-set-link stack'}>
      {surface === 'default' ? linkedSummary : null}
      {disabled ? null : surface === 'trigger' ? (
        <button
          className={triggerClassName}
          type="button"
          disabled={pending}
          aria-label={`${pickerLabel} for ${clientName}`}
          onClick={openPicker}
        >
          {pickerLabel}
        </button>
      ) : (
        <div className="chip-row">
          <button
            className="btn btn-ghost"
            type="button"
            disabled={pending}
            onClick={openPicker}
          >
            {pickerLabel}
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
            <button className="btn btn-danger" type="button" disabled={pending} onClick={() => void save(null)}>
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
      {pickerMounted && typeof document !== 'undefined'
        ? createPortal(
            <div
              className={presenceClassName('share-sheet', open, pickerExiting)}
              role="presentation"
              inert={pickerExiting || undefined}
            >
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
                <SearchField
                  id={`set-picker-search-${appointmentId}`}
                  label="Search sets"
                  placeholder="Search title, date, or notes..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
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
