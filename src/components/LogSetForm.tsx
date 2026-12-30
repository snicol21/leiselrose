'use client'

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { DisclosureChevron } from './DisclosureChevron'
import { SetPhotoGrid } from './SetPhotoGrid'
import { SetTagsField } from './SetTagsField'
import { StickySaveBar } from './StickySaveBar'
import { UploadProgressMeter } from './UploadProgressMeter'
import { StudioSetVisibilityFields } from './StudioSetVisibilityFields'
import { persistToast } from './ToastProvider'
import { useUnsavedChanges } from './useUnsavedChanges'
import styles from './StudioSetUx.module.css'
import { LENGTHS, SHAPES, TECHNIQUES, nailTechniqueLabel, type NailSetTag } from '@/lib/constants'
import { isVideoFile, validateStudioMediaFiles } from '@/lib/media'
import { appendStudioMediaUploads } from '@/lib/video-poster'
import { framingIsDefault, type PhotoFraming } from '@/lib/photo-framing'
import {
  studioDirectUploadAvailable,
  studioDirectUploadError,
  uploadStudioMediaDirect,
} from '@/lib/studio-blob-client'
import { readStudioResponse, studioNetworkErrorMessage } from '@/lib/studio-http'
import { studioSetCreateJsonFromForm } from '@/lib/studio-set-request'
import { receiptSmsBlockReason, type StudioClientOption } from '@/lib/receipt-sms'
import { studioClientPickerLabel } from '@/lib/studio-client-flags'
import { todayLocalDateInputValue } from '@/lib/studio-sets'

type DraftPhoto = {
  id: string
  file: File
  url: string
  focalX: number
  focalY: number
  focalZoom: number
}

function draftPhotoId(file: File) {
  return `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`
}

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
  const formRef = useRef<HTMLFormElement>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [progress, setProgress] = useState('')
  const [progressRatio, setProgressRatio] = useState(0)
  const [uploadDone, setUploadDone] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [tags, setTags] = useState<NailSetTag[]>([])
  const [colorTags, setColorTags] = useState<string[]>([])
  const [vibeTags, setVibeTags] = useState<string[]>([])
  const [photos, setPhotos] = useState<DraftPhoto[]>([])
  const [clientId, setClientId] = useState(defaultClientId || '')
  const localToday = useLocalToday()
  const [completedAtOverride, setCompletedAtOverride] = useState<string | null>(null)
  const completedAt = completedAtOverride ?? localToday
  const [sendReceiptSms, setSendReceiptSms] = useState(false)
  useUnsavedChanges(dirty && !pending)

  const selectedClient = clients.find((client) => String(client.id) === clientId)
  const smsBlockReason = receiptSmsBlockReason(selectedClient)
  const receiptSmsChecked = Boolean(sendReceiptSms && !smsBlockReason)
  const objectUrlsRef = useRef<string[]>([])
  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url)
    }
  }, [])

  function markDirty() {
    setDirty(true)
  }

  function discardChanges() {
    formRef.current?.reset()
    for (const photo of photos) URL.revokeObjectURL(photo.url)
    objectUrlsRef.current = []
    setPhotos([])
    setTags([])
    setColorTags([])
    setVibeTags([])
    setClientId(defaultClientId || '')
    setCompletedAtOverride(null)
    setSendReceiptSms(false)
    setError('')
    setProgress('')
    setDirty(false)
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setUploadDone(false)
    setProgressRatio(0)
    setProgress(photos.length ? 'Preparing photos...' : 'Saving set...')
    const form = event.currentTarget
    const data = new FormData(form)
    data.delete('photos')
    data.delete('posters')
    if (!receiptSmsChecked) data.delete('sendReceiptSms')
    const title = String(data.get('title') || 'set')
    const files = photos.map((photo) => photo.file)
    const mediaError = validateStudioMediaFiles(files)
    if (mediaError) {
      setPending(false)
      setProgress('')
      setError(mediaError)
      return
    }
    try {
      let response: Response
      if (files.length && (await studioDirectUploadAvailable())) {
        const media = await uploadStudioMediaDirect(files, (message, ratio) => {
          setProgress(message)
          if (typeof ratio === 'number') setProgressRatio(ratio)
        })
        setProgressRatio(1)
        setUploadDone(true)
        setProgress('Saving set...')
        response = await fetch('/api/studio/sets', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(studioSetCreateJsonFromForm(data, media)),
        })
      } else {
        if (files.length) {
          setProgress(files.length === 1 ? 'Uploading photo 1 of 1...' : `Uploading ${files.length} photos...`)
          await appendStudioMediaUploads(data, files)
        }
        setProgress('Saving set...')
        response = await fetch('/api/studio/sets', {
          method: 'POST',
          credentials: 'include',
          body: data,
        })
      }
      const result = await readStudioResponse(response, 'Could not save this set.')
      if (!result.ok) {
        setPending(false)
        setProgress('')
        setError(result.error)
        return
      }
      const createdId = result.payload.id
      if (createdId && photos.some((photo) => !framingIsDefault(photo))) {
        setProgress('Saving photo framing...')
        const detail = await fetch(`/api/studio/sets/${createdId}`, { credentials: 'include' })
        const detailResult = await readStudioResponse(detail, 'Could not save this set.')
        const savedPhotos = Array.isArray((detailResult.payload.set as { photos?: Array<{ id?: number }> } | undefined)?.photos)
          ? ((detailResult.payload.set as { photos: Array<{ id?: number }> }).photos)
          : []
        for (const [index, photo] of photos.entries()) {
          if (framingIsDefault(photo) || !savedPhotos[index]?.id) continue
          await fetch(`/api/studio/sets/${createdId}/photos/${savedPhotos[index].id}`, {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              focalX: photo.focalX,
              focalY: photo.focalY,
              focalZoom: photo.focalZoom,
            }),
          })
        }
      }
      setDirty(false)
      setPending(false)
      setProgress('')
      persistToast(`Set saved · ${title}`)
      router.push(`/studio/sets/${createdId}`)
      router.refresh()
    } catch (error) {
      setPending(false)
      setProgress('')
      setError(studioDirectUploadError(error, studioNetworkErrorMessage('Could not save this set.')))
    }
  }

  return (
    <form
      ref={formRef}
      id="log-set-form"
      className="stack"
      onSubmit={onSubmit}
      onInput={markDirty}
      onChange={markDirty}
    >
      <div className="field">
        <p className="meta">Photos & clips</p>
        <SetPhotoGrid
          items={photos.map((photo, index) => ({
            id: photo.id,
            media: {
              url: photo.url,
              mimeType: photo.file.type,
              filename: photo.file.name,
              name: photo.file.name,
              alt: isVideoFile(photo.file) ? `Selected clip ${index + 1}` : `Selected photo ${index + 1}`,
              focalX: photo.focalX,
              focalY: photo.focalY,
              focalZoom: photo.focalZoom,
            },
          }))}
          disabled={pending}
          addInputId="photos"
          onReorder={(nextIds) => {
            setPhotos((current) => nextIds.map((id) => current.find((photo) => photo.id === id)).filter((photo): photo is DraftPhoto => Boolean(photo)))
            markDirty()
          }}
          onRemove={(id) => {
            setPhotos((current) => {
              const removed = current.find((photo) => photo.id === id)
              if (removed) {
                URL.revokeObjectURL(removed.url)
                objectUrlsRef.current = objectUrlsRef.current.filter((url) => url !== removed.url)
              }
              return current.filter((photo) => photo.id !== id)
            })
            markDirty()
          }}
          onAddFiles={(files) => {
            setError('')
            setPhotos((current) => [
              ...current,
              ...files.map((file) => {
                const url = URL.createObjectURL(file)
                objectUrlsRef.current.push(url)
                return {
                  id: draftPhotoId(file),
                  file,
                  url,
                  focalX: 50,
                  focalY: 50,
                  focalZoom: 1,
                }
              }),
            ])
            markDirty()
          }}
          onSaveFraming={(id, framing: PhotoFraming) => {
            setPhotos((current) => current.map((photo) => (photo.id === id ? { ...photo, ...framing } : photo)))
            markDirty()
            return true
          }}
          onAddError={setError}
        />
        <p className="meta">Tap a photo to adjust crop and zoom. Drag the grip to reorder. Slot 1 is the cover. Short MP4, MOV, or WebM clips from Camera Roll, up to 25 MB each.</p>
      </div>
      <StudioSetVisibilityFields disabled={pending} />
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
        <input id="title" name="title" autoCapitalize="sentences" required />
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
        <summary className="disclosure-toggle">
          More details
          <DisclosureChevron />
        </summary>
        <div className="stack">
          <div className="set-detail-row">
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
                  <option key={technique} value={technique}>
                    {nailTechniqueLabel(technique)}
                  </option>
                ))}
              </select>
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
          <div className="field">
            <label htmlFor="notes">Leisel&apos;s notes</label>
            <textarea id="notes" name="notes" rows={3} />
            <p className="meta">Private studio notes. Clients never see these.</p>
          </div>
        </div>
      </details>
      {progress || uploadDone ? (
        <UploadProgressMeter message={progress} ratio={progressRatio} done={uploadDone && !pending} />
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? progress || 'Saving...' : 'Save set'}
      </button>
      <StickySaveBar
        dirty={dirty}
        pending={pending}
        formId="log-set-form"
        onDiscard={discardChanges}
        saveLabel="Save set"
      />
    </form>
  )
}
