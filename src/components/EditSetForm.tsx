'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { LookbookPhotos } from './LookbookPhotos'
import { MergeSetSheet } from './MergeSetSheet'
import { NailStripEditor, type NailStripDraft } from './NailStripEditor'
import { StickySaveBar } from './StickySaveBar'
import { TagToggleChips } from './TagToggleChips'
import { useToast } from './ToastProvider'
import { useUnsavedChanges } from './useUnsavedChanges'
import styles from './StudioSetUx.module.css'
import { LENGTHS, SHAPES, TECHNIQUES, type NailSetTag } from '@/lib/constants'
import { studioClientPickerLabel } from '@/lib/studio-client-flags'
import {
  centsToDollarsInput,
  joinFreeformTags,
  movePhoto,
  toDateInputValue,
  type StudioPhoto,
  type StudioSetRecord,
} from '@/lib/studio-sets'

type ClientOption = { id: number; displayName: string; isAdmin?: boolean | null }

function detailsSnapshot(values: {
  title: string
  notes: string
  paymentNotes: string
  completedAt: string
  shape: string
  length: string
  technique: string
  tags: NailSetTag[]
  colorTags: string
  vibeTags: string
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: string
  price: string
  durationMinutes: string
}) {
  return JSON.stringify(values)
}

export function EditSetForm({
  set,
  clients,
  mergeSets = [],
}: {
  set: StudioSetRecord
  clients: ClientOption[]
  mergeSets?: StudioSetRecord[]
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [title, setTitle] = useState(set.title)
  const [notes, setNotes] = useState(set.notes)
  const [paymentNotes, setPaymentNotes] = useState(set.paymentNotes)
  const [completedAt, setCompletedAt] = useState(toDateInputValue(set.completedAt))
  const [shape, setShape] = useState(set.shape)
  const [length, setLength] = useState(set.length)
  const [technique, setTechnique] = useState(set.technique)
  const [tags, setTags] = useState<NailSetTag[]>(set.tags)
  const [colorTags, setColorTags] = useState(joinFreeformTags(set.colorTags))
  const [vibeTags, setVibeTags] = useState(joinFreeformTags(set.vibeTags))
  const [featuredInLookbook, setFeaturedInLookbook] = useState(set.featuredInLookbook)
  const [leiselsPick, setLeiselsPick] = useState(set.leiselsPick)
  const [clientId, setClientId] = useState(set.clientId ? String(set.clientId) : '')
  const pickerClients = useMemo(() => {
    if (!set.clientId || clients.some((client) => client.id === set.clientId)) return clients
    return [...clients, { id: set.clientId, displayName: set.clientName || 'Linked client' }]
  }, [clients, set.clientId, set.clientName])
  const [price, setPrice] = useState(centsToDollarsInput(set.priceCents))
  const [durationMinutes, setDurationMinutes] = useState(
    set.durationMinutes != null ? String(set.durationMinutes) : '',
  )
  const [photos, setPhotos] = useState<StudioPhoto[]>(set.photos)
  const [detailStrip, setDetailStrip] = useState(set.detailStrip)
  const [stripDraft, setStripDraft] = useState<NailStripDraft>({ blob: null, include: false })
  const [pendingStripFiles, setPendingStripFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [confirmRemovePhotoId, setConfirmRemovePhotoId] = useState<number | null>(null)
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    detailsSnapshot({
      title: set.title,
      notes: set.notes,
      paymentNotes: set.paymentNotes,
      completedAt: toDateInputValue(set.completedAt),
      shape: set.shape,
      length: set.length,
      technique: set.technique,
      tags: set.tags,
      colorTags: joinFreeformTags(set.colorTags),
      vibeTags: joinFreeformTags(set.vibeTags),
      featuredInLookbook: set.featuredInLookbook,
      leiselsPick: set.leiselsPick,
      clientId: set.clientId ? String(set.clientId) : '',
      price: centsToDollarsInput(set.priceCents),
      durationMinutes: set.durationMinutes != null ? String(set.durationMinutes) : '',
    }),
  )

  const photoIds = useMemo(() => photos.map((photo) => photo.id), [photos])
  const stripSources = pendingStripFiles.length ? pendingStripFiles : photos.map((photo) => photo.url)
  const onStripDraft = useCallback((draft: NailStripDraft) => setStripDraft(draft), [])
  const currentSnapshot = detailsSnapshot({
    title,
    notes,
    paymentNotes,
    completedAt,
    shape,
    length,
    technique,
    tags,
    colorTags,
    vibeTags,
    featuredInLookbook,
    leiselsPick,
    clientId,
    price,
    durationMinutes,
  })
  const dirty = currentSnapshot !== savedSnapshot
  useUnsavedChanges(dirty && !pending)

  async function saveFields(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setNotice('')
    const response = await fetch(`/api/studio/sets/${set.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        notes,
        paymentNotes,
        completedAt,
        shape,
        length,
        technique,
        tags,
        colorTags,
        vibeTags,
        featuredInLookbook,
        leiselsPick,
        clientId: clientId || null,
        price,
        durationMinutes,
      }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not save this set.')
      return
    }
    if (stripDraft.include && stripDraft.blob) {
      await saveStrip(false)
    }
    setSavedSnapshot(currentSnapshot)
    setNotice('Set saved.')
    showToast(`Set saved · ${title}`)
    router.refresh()
  }

  async function saveStrip(showNotice = true) {
    if (!stripDraft.include || !stripDraft.blob) return
    setPending(true)
    setError('')
    const form = new FormData()
    form.set('detailStrip', stripDraft.blob, 'nail-strip.png')
    const response = await fetch(`/api/studio/sets/${set.id}/strip`, {
      method: 'POST',
      credentials: 'include',
      body: form,
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not save the close-up strip.')
      return
    }
    setDetailStrip(data.set?.detailStrip || null)
    setStripDraft({ blob: null, include: false })
    if (showNotice) setNotice('Close-up strip saved.')
    router.refresh()
  }

  async function removeStrip() {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${set.id}/strip`, {
      method: 'DELETE',
      credentials: 'include',
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not remove the close-up strip.')
      return
    }
    setDetailStrip(null)
    setNotice('Close-up strip removed.')
    router.refresh()
  }

  async function uploadPhotos(files: FileList | null) {
    if (!files?.length) return
    setPending(true)
    setError('')
    const form = new FormData()
    for (const file of files) form.append('photos', file)
    const response = await fetch(`/api/studio/sets/${set.id}/photos`, {
      method: 'POST',
      credentials: 'include',
      body: form,
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not upload photos.')
      return
    }
    setPhotos(data.set?.photos || [])
    setDetailStrip(data.set?.detailStrip || null)
    setPendingStripFiles([])
    setNotice('Photos added.')
    router.refresh()
  }

  async function removePhoto(photoId: number) {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${set.id}/photos/${photoId}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not remove that photo.')
      return
    }
    setPhotos(data.set?.photos || [])
    setConfirmRemovePhotoId(null)
    setNotice('Photo removed from this set.')
    router.refresh()
  }

  async function savePhotoOrder(nextIds: number[]) {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${set.id}/photos`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photoIds: nextIds }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not reorder photos.')
      return
    }
    setPhotos(data.set?.photos || [])
    router.refresh()
  }

  async function deleteSet() {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${set.id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not delete this set.')
      return
    }
    router.push('/studio/sets')
    router.refresh()
  }

  return (
    <div className="stack">
      <section className="panel stack">
        <h2>Photos</h2>
        {photos.length ? (
          <LookbookPhotos
            photos={photos}
            detailStrip={detailStrip}
            share={{
              title: set.title,
              path: set.featuredInLookbook
                ? `/sets/${set.id}`
                : set.receiptShareToken
                  ? `/sets/${set.id}?share=${set.receiptShareToken}`
                  : `/sets/${set.id}`,
            }}
          />
        ) : null}
        {photos.length || pendingStripFiles.length ? (
          <NailStripEditor
            sources={stripSources}
            existingUrl={detailStrip?.url}
            disabled={pending}
            onDraftChange={onStripDraft}
            onRemoveExisting={() => {
              void removeStrip()
            }}
          />
        ) : null}
        {stripDraft.include && stripDraft.blob ? (
          <button className="btn btn-primary" type="button" disabled={pending} onClick={() => void saveStrip()}>
            Save close-up strip
          </button>
        ) : null}
        {photos.length ? (
          <div className="photo-editor">
            {photos.map((photo, index) => (
              <article className="photo-editor-card" key={photo.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="photo-editor-thumb" src={photo.url} alt={photo.alt} />
                <p className="meta">{index === 0 ? 'Cover photo' : `Photo ${index + 1}`}</p>
                <div className="chip-row">
                  {index > 0 ? (
                    <button
                      className="btn btn-ghost"
                      type="button"
                      disabled={pending}
                      onClick={() => savePhotoOrder(movePhoto(photoIds, photo.id, 'cover'))}
                    >
                      Make cover
                    </button>
                  ) : null}
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={pending || index === 0}
                    onClick={() => savePhotoOrder(movePhoto(photoIds, photo.id, 'left'))}
                  >
                    Move left
                  </button>
                  <button
                    className="btn btn-ghost"
                    type="button"
                    disabled={pending || index === photos.length - 1}
                    onClick={() => savePhotoOrder(movePhoto(photoIds, photo.id, 'right'))}
                  >
                    Move right
                  </button>
                  {confirmRemovePhotoId === photo.id ? (
                    <div className={styles.confirmRow}>
                      <button
                        className={`btn ${styles.danger}`}
                        type="button"
                        disabled={pending}
                        onClick={() => void removePhoto(photo.id)}
                      >
                        Confirm remove
                      </button>
                      <button
                        className="btn btn-ghost"
                        type="button"
                        disabled={pending}
                        onClick={() => setConfirmRemovePhotoId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      className="btn btn-ghost"
                      type="button"
                      disabled={pending}
                      onClick={() => setConfirmRemovePhotoId(photo.id)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="meta">No photos on this set yet. Paid visits can stay photo-less.</p>
        )}
        <div className="field">
          <label htmlFor="add-photos">Add photos</label>
          <input
            id="add-photos"
            type="file"
            accept="image/*"
            multiple
            disabled={pending}
            onChange={(event) => {
              const files = [...(event.target.files || [])]
              setPendingStripFiles(files)
              void uploadPhotos(event.target.files)
              event.currentTarget.value = ''
            }}
          />
        </div>
      </section>

      <MergeSetSheet set={set} sets={mergeSets} />

      <form id="edit-set-form" className="panel stack" onSubmit={saveFields}>
        <h2>Set details</h2>
        <div className="field">
          <label htmlFor="title">Title</label>
          <input id="title" value={title} onChange={(event) => setTitle(event.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="notes">Description / notes</label>
          <textarea id="notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </div>
        <div className="field date-field">
          <label htmlFor="completedAt">Date performed</label>
          <input
            id="completedAt"
            className="native-date-input"
            type="date"
            value={completedAt}
            onChange={(event) => setCompletedAt(event.target.value)}
            required
          />
        </div>
        <div className="filter-row">
          <div className="field">
            <label htmlFor="shape">Shape</label>
            <select id="shape" value={shape} onChange={(event) => setShape(event.target.value as typeof shape)}>
              <option value="">Not set</option>
              {SHAPES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="length">Length</label>
            <select id="length" value={length} onChange={(event) => setLength(event.target.value as typeof length)}>
              <option value="">Not set</option>
              {LENGTHS.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="technique">Technique</label>
            <select
              id="technique"
              value={technique}
              onChange={(event) => setTechnique(event.target.value as typeof technique)}
            >
              <option value="">Not set</option>
              {TECHNIQUES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="durationMinutes">Duration (minutes)</label>
            <input
              id="durationMinutes"
              type="number"
              min={0}
              inputMode="numeric"
              value={durationMinutes}
              onChange={(event) => setDurationMinutes(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <span className="meta">Studio tags</span>
          <TagToggleChips value={tags} onChange={setTags} />
        </div>
        <div className="field">
          <label htmlFor="colorTags">Color tags (comma separated)</label>
          <input
            id="colorTags"
            value={colorTags}
            placeholder="peachy, chrome, cherry"
            onChange={(event) => setColorTags(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="vibeTags">Vibe tags (comma separated)</label>
          <input
            id="vibeTags"
            value={vibeTags}
            placeholder="glossy, soft glam"
            onChange={(event) => setVibeTags(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="clientId">Linked client</label>
          <select id="clientId" value={clientId} onChange={(event) => setClientId(event.target.value)}>
            <option value="">None (Lookbook only)</option>
            {pickerClients.map((client) => (
              <option key={client.id} value={client.id}>
                {studioClientPickerLabel(client)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="price">Amount received (USD)</label>
          <input
            id="price"
            type="number"
            inputMode="decimal"
            min={0}
            step="0.01"
            placeholder="$0.00"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="paymentNotes">Payment notes</label>
          <textarea
            id="paymentNotes"
            rows={2}
            placeholder="Charged $65, tip $10"
            value={paymentNotes}
            onChange={(event) => setPaymentNotes(event.target.value)}
          />
        </div>
        <label>
          <input
            type="checkbox"
            checked={featuredInLookbook}
            onChange={(event) => setFeaturedInLookbook(event.target.checked)}
          />
          Feature in Lookbook
        </label>
        <label>
          <input
            type="checkbox"
            checked={leiselsPick}
            onChange={(event) => setLeiselsPick(event.target.checked)}
          />
          Leisel&apos;s Pick
        </label>
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="notice" role="status" aria-live="polite">
            {notice}
          </p>
        ) : null}
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? 'Saving...' : 'Save set'}
        </button>
        <StickySaveBar dirty={dirty} pending={pending} label="Save set" formId="edit-set-form" />
      </form>

      <section className="panel stack">
        <h2>Delete set</h2>
        <p className="meta">This removes the set from studio history and the Lookbook. Photos stay in the media library.</p>
        {confirmDelete ? (
          <div className="chip-row">
            <button
              className={`btn ${styles.danger}`}
              type="button"
              disabled={pending}
              onClick={() => void deleteSet()}
            >
              Confirm delete
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setConfirmDelete(false)}>
              Keep set
            </button>
          </div>
        ) : (
          <button className="btn btn-ghost" type="button" onClick={() => setConfirmDelete(true)}>
            Delete set
          </button>
        )}
      </section>
    </div>
  )
}
