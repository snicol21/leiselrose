'use client'

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { NailStripEditor, type NailStripDraft } from './NailStripEditor'
import { SetTagsField } from './SetTagsField'
import { StickySaveBar } from './StickySaveBar'
import { persistToast } from './ToastProvider'
import { useUnsavedChanges } from './useUnsavedChanges'
import styles from './StudioSetUx.module.css'
import { LENGTHS, SHAPES, TECHNIQUES, type NailSetTag } from '@/lib/constants'
import { isVideoFile, MEDIA_FILE_ACCEPT, validateStudioMediaFiles } from '@/lib/media'
import { receiptSmsBlockReason, type StudioClientOption } from '@/lib/receipt-sms'
import { studioClientPickerLabel } from '@/lib/studio-client-flags'
import { todayLocalDateInputValue } from '@/lib/studio-sets'

function subscribeNoop() {
  return () => undefined
}

function useLocalToday() {
  return useSyncExternalStore(subscribeNoop, todayLocalDateInputValue, () => '')
}

export function LogSetForm({
  clients,
  defaultClientId,
}: {
  clients: StudioClientOption[]
  defaultClientId?: string
}) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [tags, setTags] = useState<NailSetTag[]>([])
  const [colorTags, setColorTags] = useState<string[]>([])
  const [vibeTags, setVibeTags] = useState<string[]>([])
  const [photos, setPhotos] = useState<File[]>([])
  const [clientId, setClientId] = useState(defaultClientId || '')
  const localToday = useLocalToday()
  const [completedAtOverride, setCompletedAtOverride] = useState<string | null>(null)
  const completedAt = completedAtOverride ?? localToday
  const [sendReceiptSms, setSendReceiptSms] = useState(false)
  const [stripDraft, setStripDraft] = useState<NailStripDraft>({ blob: null, include: false })
  const onStripDraft = useCallback((draft: NailStripDraft) => setStripDraft(draft), [])
  useUnsavedChanges(dirty && !pending)

  const selectedClient = clients.find((client) => String(client.id) === clientId)
  const smsBlockReason = receiptSmsBlockReason(selectedClient)
  const receiptSmsChecked = Boolean(sendReceiptSms && !smsBlockReason)
  const photoPreviews = useMemo(
    () => photos.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [photos],
  )

  useEffect(() => {
    return () => {
      for (const preview of photoPreviews) URL.revokeObjectURL(preview.url)
    }
  }, [photoPreviews])

  function markDirty() {
    setDirty(true)
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = event.currentTarget
    const data = new FormData(form)
    data.delete('photos')
    for (const file of photos) data.append('photos', file)
    if (!receiptSmsChecked) data.delete('sendReceiptSms')
    if (stripDraft.include && stripDraft.blob) {
      data.set('detailStrip', stripDraft.blob, 'nail-strip.png')
    }
    const title = String(data.get('title') || 'set')
    const mediaError = validateStudioMediaFiles(photos)
    if (mediaError) {
      setPending(false)
      setError(mediaError)
      return
    }
    const response = await fetch('/api/studio/sets', {
      method: 'POST',
      credentials: 'include',
      body: data,
    })
    const payload = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(payload.error || 'Could not save this set.')
      return
    }
    setDirty(false)
    persistToast(`Set saved · ${title}`)
    router.push(`/studio/sets/${payload.id}`)
    router.refresh()
  }

  return (
    <form id="log-set-form" className="stack" onSubmit={onSubmit} onInput={markDirty} onChange={markDirty}>
      <div className="field">
        <label htmlFor="photos">Photos & clips</label>
        <input
          id="photos"
          type="file"
          accept={MEDIA_FILE_ACCEPT}
          multiple
          onChange={(event) => {
            const next = [...(event.target.files || [])]
            const mediaError = validateStudioMediaFiles(next)
            if (mediaError) {
              setError(mediaError)
              event.currentTarget.value = ''
              return
            }
            if (next.length) {
              setError('')
              setPhotos((current) => [...current, ...next])
              markDirty()
            }
            event.currentTarget.value = ''
          }}
        />
        <p className="meta">Add photos or short videos from your iPhone Camera Roll. Clips can be up to 25 MB.</p>
      </div>
      {photoPreviews.length ? (
        <div className={styles.previewGrid}>
          {photoPreviews.map((preview, index) => (
            <article className={styles.previewCard} key={`${preview.file.name}-${preview.file.size}-${preview.file.lastModified}-${index}`}>
              {isVideoFile(preview.file) ? (
                <span className={`set-media ${styles.previewMedia}`}>
                  <video
                    className={styles.previewThumb}
                    src={preview.url}
                    muted
                    playsInline
                    loop
                    preload="metadata"
                    aria-label={`Selected clip ${index + 1}`}
                  />
                  <span className="video-badge is-compact" aria-hidden="true">
                    <span className="video-badge-icon" />
                    <span className="video-badge-label">Video</span>
                  </span>
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img className={styles.previewThumb} src={preview.url} alt={`Selected photo ${index + 1}`} />
              )}
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => {
                  setPhotos((current) => current.filter((_, photoIndex) => photoIndex !== index))
                  markDirty()
                }}
              >
                Remove
              </button>
            </article>
          ))}
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="clientId">Client</label>
        <select
          id="clientId"
          name="clientId"
          value={clientId}
          onChange={(event) => {
            setClientId(event.target.value)
            markDirty()
          }}
        >
          <option value="">Unassigned</option>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {studioClientPickerLabel(client)}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="title">Set title</label>
        <input id="title" name="title" required />
      </div>
      <div className="field date-field">
        <label htmlFor="completedAt">Date</label>
        <input
          id="completedAt"
          className="native-date-input"
          name="completedAt"
          type="date"
          value={completedAt}
          onChange={(event) => {
            setCompletedAtOverride(event.target.value)
            markDirty()
          }}
          required
        />
      </div>
      <div className="money-row">
        <div className="field">
          <label htmlFor="price">Charged ($)</label>
          <input id="price" name="price" type="number" inputMode="decimal" min={0} step="0.01" placeholder="Amount" enterKeyHint="next" />
        </div>
        <div className="field">
          <label htmlFor="tip">Tip ($)</label>
          <input id="tip" name="tip" type="number" inputMode="decimal" min={0} step="0.01" placeholder="Amount" enterKeyHint="next" />
        </div>
      </div>
      <label>
        <input type="checkbox" name="featuredInLookbook" /> Feature in Lookbook
      </label>
      {clientId ? (
        <>
          <label>
            <input
              type="checkbox"
              name="sendReceiptSms"
              checked={receiptSmsChecked}
              disabled={Boolean(smsBlockReason)}
              onChange={(event) => {
                setSendReceiptSms(event.target.checked)
                markDirty()
              }}
            />{' '}
            Send receipt SMS
          </label>
          {smsBlockReason ? <p className={`meta ${styles.smsNote}`}>{smsBlockReason}</p> : null}
        </>
      ) : null}
      <details className="set-more">
        <summary>More details</summary>
        <div className="stack">
          {photos.length ? (
            <NailStripEditor
              sources={photos.filter((file) => !isVideoFile(file))}
              disabled={pending}
              onDraftChange={onStripDraft}
            />
          ) : null}
          <div className="filter-row">
            <div className="field">
              <label htmlFor="shape">Shape</label>
              <select id="shape" name="shape" defaultValue="">
                <option value="">Not set</option>
                {SHAPES.map((shape) => (
                  <option key={shape}>{shape}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="length">Length</label>
              <select id="length" name="length" defaultValue="">
                <option value="">Not set</option>
                {LENGTHS.map((length) => (
                  <option key={length}>{length}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="technique">Technique</label>
              <select id="technique" name="technique" defaultValue="">
                <option value="">Not set</option>
                {TECHNIQUES.map((technique) => (
                  <option key={technique}>{technique}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="durationMinutes">Duration (minutes)</label>
              <input id="durationMinutes" name="durationMinutes" type="number" inputMode="numeric" min={0} enterKeyHint="next" />
            </div>
          </div>
          <SetTagsField
            value={{ tags, colorTags, vibeTags }}
            onChange={(next) => {
              setTags(next.tags)
              setColorTags(next.colorTags)
              setVibeTags(next.vibeTags)
              markDirty()
            }}
            disabled={pending}
            colorTagsName="colorTags"
            vibeTagsName="vibeTags"
            studioTagsName="tags"
          />
          <label>
            <input type="checkbox" name="leiselsPick" /> Leisel&apos;s Pick
          </label>
          <div className="field">
            <label htmlFor="notes">Leisel&apos;s notes</label>
            <textarea id="notes" name="notes" rows={3} />
            <p className="meta">Private studio notes. Clients never see these.</p>
          </div>
        </div>
      </details>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? 'Saving...' : 'Save finished set'}
      </button>
      <StickySaveBar dirty={dirty} pending={pending} label="Save finished set" formId="log-set-form" />
    </form>
  )
}
