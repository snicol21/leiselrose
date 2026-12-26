'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { useToast } from './ToastProvider'
import { useDialogFocus } from './useDialogFocus'
import { formatDate, formatMoney, totalReceivedCents } from '@/lib/analytics'
import {
  groupMergeCandidates,
  mergeableFromStudioSet,
  mergeSets,
  toMergeCandidate,
  type MergeCandidate,
} from '@/lib/merge-sets'
import type { StudioSetRecord } from '@/lib/studio-sets'
import '@/app/(frontend)/studio-track-c.css'

export function MergeSetSheet({
  set,
  sets,
}: {
  set: StudioSetRecord
  sets: StudioSetRecord[]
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
  const [selected, setSelected] = useState<MergeCandidate | null>(null)

  const candidates = useMemo(() => sets.map(toMergeCandidate), [sets])
  const currentCandidate = useMemo(() => toMergeCandidate(set), [set])
  const grouped = useMemo(
    () => groupMergeCandidates(currentCandidate, candidates, query),
    [candidates, currentCandidate, query],
  )
  const visibleCount = grouped.reduce((sum, group) => sum + group.sets.length, 0)
  const selectedRecord = selected ? sets.find((item) => item.id === selected.id) || null : null
  const preview = selectedRecord
    ? mergeSets(mergeableFromStudioSet(set), mergeableFromStudioSet(selectedRecord))
    : null
  const previewClientName =
    preview?.clientId == null
      ? null
      : sets.find((item) => item.clientId === preview.clientId)?.clientName || set.clientName

  useDialogFocus(open, closeRef, panelRef)

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeSheet()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function closeSheet() {
    setOpen(false)
    setQuery('')
    setSelected(null)
    setError('')
  }

  async function mergeSelected() {
    if (!selected || pending) return
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${set.id}/merge`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceSetId: selected.id }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not merge these sets.')
      return
    }
    const nextTitle = data.set?.title || preview?.title || set.title
    showToast(`Merged into ${nextTitle}`)
    closeSheet()
    router.refresh()
  }

  function renderGroup(title: string, rows: MergeCandidate[]) {
    if (!rows.length) return null
    const showReasons = title === 'Suggested matches'
    return (
      <section className="set-picker-group">
        <h3>{title}</h3>
        <div className="set-picker-list">
          {rows.map((candidate) => {
            const reasons = showReasons ? (candidate.reasons || []).slice(0, 2) : []
            return (
              <button
                className={`set-picker-option${selected?.id === candidate.id ? ' is-current' : ''}`}
                type="button"
                key={candidate.id}
                disabled={pending}
                onClick={() => {
                  setSelected(candidate)
                  setError('')
                }}
              >
                {candidate.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="set-picker-thumb" src={candidate.photoUrl} alt={candidate.photoAlt || candidate.title} />
                ) : (
                  <span className="set-picker-thumb" aria-hidden="true" />
                )}
                <span className="set-picker-copy">
                  <strong>{candidate.title}</strong>
                  <span className="meta">
                    {[
                      candidate.clientName || 'Unassigned',
                      formatDate(candidate.completedAt),
                      totalReceivedCents(candidate.priceCents, candidate.tipCents) > 0
                        ? formatMoney(totalReceivedCents(candidate.priceCents, candidate.tipCents))
                        : '',
                      candidate.photoCount === 1 ? '1 photo' : `${candidate.photoCount} photos`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {reasons.length ? (
                    <span className="set-picker-reasons">
                      {reasons.map((reason) => (
                        <span className="set-picker-reason" key={reason}>
                          {reason}
                        </span>
                      ))}
                    </span>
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
    <section className="panel stack merge-set-panel">
      <h2>Combine duplicate set</h2>
      <p className="meta">
        Merge this record with another set so photos, client, payment, and notes live on one visit.
      </p>
      <button
        className="btn btn-primary"
        type="button"
        onClick={() => {
          setSelected(null)
          setError('')
          setOpen(true)
        }}
      >
        Merge with another set
      </button>
      {open && typeof document !== 'undefined'
        ? createPortal(
            <div className="share-sheet" role="presentation">
              <button
                className="share-sheet-backdrop"
                type="button"
                aria-label="Close merge sheet"
                onClick={closeSheet}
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
                    <p className="kicker">Studio set</p>
                    <h2 id={titleId}>Merge with another set</h2>
                    <p className="meta">Pick the duplicate record to combine into {set.title}.</p>
                  </div>
                  <button ref={closeRef} className="btn btn-ghost" type="button" onClick={closeSheet}>
                    Close
                  </button>
                </div>
                {selected && preview ? (
                  <div className="inline-confirm merge-preview">
                    <h3>Preview and confirm</h3>
                    <p>
                      The merged set will keep <strong>{preview.title}</strong>
                      {previewClientName ? ` for ${previewClientName}` : ''}.
                    </p>
                    <ul className="merge-preview-list">
                      <li>Client: {previewClientName || 'Unassigned'}</li>
                      <li>Date: {formatDate(preview.completedAt)}</li>
                      <li>
                        Charged: {preview.priceCents > 0 ? formatMoney(preview.priceCents) : 'None'}
                        {preview.tipCents > 0 ? ` · Tip: ${formatMoney(preview.tipCents)}` : ''}
                      </li>
                      <li>
                        Photos: {preview.photoIds.length === 1 ? '1 photo' : `${preview.photoIds.length} photos`}
                      </li>
                    </ul>
                    <p className="meta">
                      {selected.title} will be removed. Photos stay safe in the media library.
                    </p>
                    <div className="chip-row">
                      <button
                        className="btn btn-primary"
                        type="button"
                        disabled={pending}
                        onClick={() => void mergeSelected()}
                      >
                        {pending ? 'Merging...' : 'Merge sets'}
                      </button>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        disabled={pending}
                        onClick={() => setSelected(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
                <div className="field">
                  <label htmlFor={`merge-set-search-${set.id}`}>Search sets</label>
                  <input
                    id={`merge-set-search-${set.id}`}
                    className="search"
                    type="search"
                    placeholder="Search by title, client, date, notes, reason..."
                    value={query}
                    enterKeyHint="search"
                    autoComplete="off"
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </div>
                <p className="meta">
                  {visibleCount} of {Math.max(sets.length - 1, 0)} sets
                </p>
                {grouped.map((group) => renderGroup(group.title, group.sets))}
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
    </section>
  )
}
