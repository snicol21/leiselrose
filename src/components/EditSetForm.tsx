'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DisclosureChevron } from './DisclosureChevron'
import { SetPhotoGrid } from './SetPhotoGrid'
import { SetTagsField } from './SetTagsField'
import { StickySaveBar } from './StickySaveBar'
import { UploadProgressMeter } from './UploadProgressMeter'
import { StudioSetVisibilityFields } from './StudioSetVisibilityFields'
import { useToast } from './ToastProvider'
import { useUnsavedChanges } from './useUnsavedChanges'
import { LENGTHS, SHAPES, TECHNIQUES, nailTechniqueLabel, type NailSetTag } from '@/lib/constants'
import { isVideoFile, validateStudioMediaFiles } from '@/lib/media'
import { appendStudioMediaUploads } from '@/lib/video-poster'
import {
  studioDirectUploadAvailable,
  studioDirectUploadError,
  uploadStudioMediaDirect,
} from '@/lib/studio-blob-client'
import { readStudioResponse, studioNetworkErrorMessage } from '@/lib/studio-http'
import { normalizePhotoFraming, type PhotoFraming } from '@/lib/photo-framing'
import {
  saveChangesDisabled,
  studioSetDetailsSnapshot,
  studioSetEditIsDirty,
  studioSetPhotosSnapshot,
  type StudioEditPhotoDraft,
  type StudioSetDetailsDraft,
} from '@/lib/studio-edit-dirty'
import { studioClientPickerLabel } from '@/lib/studio-client-flags'
import {
  centsToDollarsInput,
  toDateInputValue,
  type StudioPhoto,
  type StudioSetRecord,
} from '@/lib/studio-sets'

type ClientOption = { id: number; displayName: string; isAdmin?: boolean | null }

type EditorPhoto = {
  key: string
  persistedId: number | null
  file?: File
  url: string
  alt: string
  mimeType?: string | null
  filename?: string | null
  cardUrl?: string | null
  thumbUrl?: string | null
  width?: number | null
  height?: number | null
  focalX?: number | null
  focalY?: number | null
  focalZoom?: number | null
  blurDataURL?: string | null
  dominantColor?: string | null
}

function detailsFromSet(set: StudioSetRecord): StudioSetDetailsDraft {
  return {
    title: set.title,
    notes: set.notes,
    completedAt: toDateInputValue(set.completedAt),
    shape: set.shape,
    length: set.length,
    technique: set.technique,
    tags: set.tags,
    colorTags: set.colorTags,
    vibeTags: set.vibeTags,
    featuredInLookbook: set.featuredInLookbook,
    leiselsPick: set.leiselsPick,
    clientId: set.clientId ? String(set.clientId) : '',
    price: centsToDollarsInput(set.priceCents),
    tip: centsToDollarsInput(set.tipCents),
  }
}

function photosFromSet(photos: StudioPhoto[]): EditorPhoto[] {
  return photos.map((photo) => ({
    key: String(photo.id),
    persistedId: photo.id,
    url: photo.url,
    alt: photo.alt,
    mimeType: photo.mimeType,
    filename: photo.filename,
    cardUrl: photo.cardUrl,
    thumbUrl: photo.thumbUrl,
    width: photo.width,
    height: photo.height,
    focalX: photo.focalX,
    focalY: photo.focalY,
    focalZoom: photo.focalZoom,
    blurDataURL: photo.blurDataURL,
    dominantColor: photo.dominantColor,
  }))
}

function savedPhotoDrafts(photos: StudioPhoto[]): StudioEditPhotoDraft[] {
  return photos.map((photo) => ({
    key: String(photo.id),
    persistedId: photo.id,
    alt: photo.alt,
    focalX: photo.focalX,
    focalY: photo.focalY,
    focalZoom: photo.focalZoom,
  }))
}

function draftPhotoKey(file: File) {
  return `draft-${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`
}

function framingChanged(photo: EditorPhoto, saved: StudioPhoto | undefined) {
  const next = normalizePhotoFraming(photo)
  const previous = normalizePhotoFraming(saved)
  return next.focalX !== previous.focalX || next.focalY !== previous.focalY || next.focalZoom !== previous.focalZoom
}

export function EditSetForm({
  set,
  clients,
}: {
  set: StudioSetRecord
  clients: ClientOption[]
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const initialDetails = detailsFromSet(set)
  const [title, setTitle] = useState(initialDetails.title)
  const [notes, setNotes] = useState(initialDetails.notes)
  const [completedAt, setCompletedAt] = useState(initialDetails.completedAt)
  const [shape, setShape] = useState(initialDetails.shape)
  const [length, setLength] = useState(initialDetails.length)
  const [technique, setTechnique] = useState(initialDetails.technique)
  const [tags, setTags] = useState<NailSetTag[]>(set.tags)
  const [colorTags, setColorTags] = useState(initialDetails.colorTags)
  const [vibeTags, setVibeTags] = useState(initialDetails.vibeTags)
  const [featuredInLookbook, setFeaturedInLookbook] = useState(initialDetails.featuredInLookbook)
  const [leiselsPick, setLeiselsPick] = useState(initialDetails.leiselsPick)
  const [clientId, setClientId] = useState(initialDetails.clientId)
  const pickerClients = useMemo(() => {
    if (!set.clientId || clients.some((client) => client.id === set.clientId)) return clients
    return [...clients, { id: set.clientId, displayName: set.clientName || 'Linked client' }]
  }, [clients, set.clientId, set.clientName])
  const [price, setPrice] = useState(initialDetails.price)
  const [tip, setTip] = useState(initialDetails.tip)
  const [photos, setPhotos] = useState<EditorPhoto[]>(() => photosFromSet(set.photos))
  const [savedPhotos, setSavedPhotos] = useState<StudioPhoto[]>(set.photos)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState('')
  const [progressRatio, setProgressRatio] = useState(0)
  const [uploadDone, setUploadDone] = useState(false)
  const [pending, setPending] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [savedDetails, setSavedDetails] = useState(initialDetails)
  const [updatedAt, setUpdatedAt] = useState(set.updatedAt)
  const objectUrlsRef = useRef<string[]>([])

  function rememberSetVersion(next: { updatedAt?: string | null } | null | undefined) {
    if (next?.updatedAt) setUpdatedAt(next.updatedAt)
  }

  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url)
    }
  }, [])

  const currentDetails = {
    title,
    notes,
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
    tip,
  }
  const dirty = studioSetEditIsDirty(
    studioSetDetailsSnapshot(savedDetails),
    studioSetDetailsSnapshot(currentDetails),
    studioSetPhotosSnapshot(savedPhotoDrafts(savedPhotos)),
    studioSetPhotosSnapshot(photos),
  )
  useUnsavedChanges(dirty && !pending)

  function applyDetails(next: StudioSetDetailsDraft) {
    setTitle(next.title)
    setNotes(next.notes)
    setCompletedAt(next.completedAt)
    setShape(next.shape)
    setLength(next.length)
    setTechnique(next.technique)
    setTags(next.tags as NailSetTag[])
    setColorTags(next.colorTags)
    setVibeTags(next.vibeTags)
    setFeaturedInLookbook(next.featuredInLookbook)
    setLeiselsPick(next.leiselsPick)
    setClientId(next.clientId)
    setPrice(next.price)
    setTip(next.tip)
  }

  function discardChanges() {
    for (const url of objectUrlsRef.current) URL.revokeObjectURL(url)
    objectUrlsRef.current = []
    applyDetails(savedDetails)
    setPhotos(photosFromSet(savedPhotos))
    setError('')
    setNotice('')
    setProgress('')
  }

  async function persistPhotos(): Promise<StudioPhoto[] | null> {
    setUploadDone(false)
    setProgressRatio(0)
    let workingPhotos = photos
    let baseline = savedPhotos
    const remainingIds = workingPhotos
      .map((photo) => photo.persistedId)
      .filter((id): id is number => id != null)
    const removedIds = baseline.map((photo) => photo.id).filter((id) => !remainingIds.includes(id))
    let latestPhotos = baseline.filter((photo) => remainingIds.includes(photo.id))

    for (const photoId of removedIds) {
      const response = await fetch(`/api/studio/sets/${set.id}/photos/${photoId}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      const result = await readStudioResponse(response, 'Could not remove that photo.')
      const data = result.payload as { error?: string; set?: { photos?: StudioPhoto[]; updatedAt?: string | null } }
      if (!result.ok) {
        setSavedPhotos(latestPhotos)
        setError(result.error)
        return null
      }
      latestPhotos = data.set?.photos || latestPhotos.filter((photo) => photo.id !== photoId)
      baseline = latestPhotos
      setSavedPhotos(latestPhotos)
      rememberSetVersion(data.set)
    }

    const added = workingPhotos.filter((photo) => photo.file)
    if (added.length) {
      const files = added.map((photo) => photo.file as File)
      const mediaError = validateStudioMediaFiles(files)
      if (mediaError) {
        setError(mediaError)
        return null
      }
      let response: Response
      if (await studioDirectUploadAvailable()) {
        const media = await uploadStudioMediaDirect(files, (message, ratio) => {
          setProgress(message)
          if (typeof ratio === 'number') setProgressRatio(ratio)
        })
        setProgressRatio(1)
        setUploadDone(true)
        setProgress('Saving set...')
        response = await fetch(`/api/studio/sets/${set.id}/photos`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ media }),
        })
      } else {
        setProgress(files.length === 1 ? 'Uploading photo 1 of 1...' : `Uploading ${files.length} photos...`)
        const form = new FormData()
        await appendStudioMediaUploads(form, files)
        setProgress('Saving set...')
        response = await fetch(`/api/studio/sets/${set.id}/photos`, {
          method: 'POST',
          credentials: 'include',
          body: form,
        })
      }
      const result = await readStudioResponse(response, 'Could not upload photos.')
      const data = result.payload as { error?: string; set?: { photos?: StudioPhoto[]; updatedAt?: string | null } }
      if (!result.ok) {
        setError(result.error)
        return null
      }
      latestPhotos = data.set?.photos || latestPhotos
      rememberSetVersion(data.set)
      const uploaded = latestPhotos.filter((photo) => !remainingIds.includes(photo.id))
      if (uploaded.length !== added.length) {
        setSavedPhotos(latestPhotos)
        setError('Could not match the new photos after upload.')
        return null
      }
      let uploadIndex = 0
      workingPhotos = workingPhotos.map((photo) => {
        if (!photo.file) return photo
        const saved = uploaded[uploadIndex++]
        if (!saved) return photo
        if (photo.url.startsWith('blob:')) {
          URL.revokeObjectURL(photo.url)
          objectUrlsRef.current = objectUrlsRef.current.filter((url) => url !== photo.url)
        }
        return {
          ...photo,
          key: String(saved.id),
          persistedId: saved.id,
          file: undefined,
          url: saved.url,
          alt: saved.alt,
          mimeType: saved.mimeType,
          filename: saved.filename,
          width: saved.width,
          height: saved.height,
        }
      })
      setPhotos(workingPhotos)
      setSavedPhotos(latestPhotos)
      baseline = latestPhotos
    }

    const orderedIds = workingPhotos
      .map((photo) => photo.persistedId)
      .filter((id): id is number => id != null)
    if (orderedIds.length !== workingPhotos.length) {
      setError('Could not save the photo order.')
      return null
    }

    const currentIds = latestPhotos.map((photo) => photo.id)
    if (orderedIds.join('|') !== currentIds.join('|')) {
      const response = await fetch(`/api/studio/sets/${set.id}/photos`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoIds: orderedIds }),
      })
      const result = await readStudioResponse(response, 'Could not reorder photos.')
      const data = result.payload as { error?: string; set?: { photos?: StudioPhoto[]; updatedAt?: string | null } }
      if (!result.ok) {
        setError(result.error)
        return null
      }
      latestPhotos = data.set?.photos || latestPhotos
      setSavedPhotos(latestPhotos)
      rememberSetVersion(data.set)
    }

    for (const photo of workingPhotos) {
      const photoId = photo.persistedId
      if (photoId == null) continue
      const saved = baseline.find((item) => item.id === photoId)
      if (!framingChanged(photo, saved)) continue
      const framing = normalizePhotoFraming(photo)
      const response = await fetch(`/api/studio/sets/${set.id}/photos/${photoId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(framing),
      })
      const result = await readStudioResponse(response, 'Could not save photo framing.')
      const data = result.payload as { error?: string; set?: { photos?: StudioPhoto[]; updatedAt?: string | null } }
      if (!result.ok) {
        setError(result.error)
        return null
      }
      latestPhotos = data.set?.photos || latestPhotos
      setSavedPhotos(latestPhotos)
      rememberSetVersion(data.set)
      baseline = latestPhotos
    }

    return latestPhotos
  }

  async function saveFields(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dirty || pending) return
    setPending(true)
    setError('')
    setNotice('')
    setProgress('Saving set...')
    try {
      const response = await fetch(`/api/studio/sets/${set.id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          notes,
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
          tip,
          updatedAt,
        }),
      })
      const result = await readStudioResponse(response, 'Could not save this set.')
      const data = result.payload as { error?: string; set?: { photos?: StudioPhoto[]; updatedAt?: string | null } }
      if (!result.ok) {
        setPending(false)
        setProgress('')
        setError(result.error)
        if (response.status === 409) router.refresh()
        return
      }
      rememberSetVersion(data.set)
      setSavedDetails(currentDetails)

      const photosDirty = studioSetPhotosSnapshot(savedPhotoDrafts(savedPhotos)) !== studioSetPhotosSnapshot(photos)
      const nextPhotos = photosDirty ? await persistPhotos() : savedPhotos
      setPending(false)
      setProgress('')
      if (!nextPhotos) return

      for (const url of objectUrlsRef.current) URL.revokeObjectURL(url)
      objectUrlsRef.current = []
      setSavedDetails(currentDetails)
      setSavedPhotos(nextPhotos)
      setPhotos(photosFromSet(nextPhotos))
      setNotice('Set saved.')
      showToast(`Set saved · ${title}`)
      router.refresh()
    } catch (error) {
      setPending(false)
      setProgress('')
      setError(studioDirectUploadError(error, studioNetworkErrorMessage('Could not save this set.')))
    }
  }

  async function deleteSet() {
    setPending(true)
    setError('')
    const response = await fetch(`/api/studio/sets/${set.id}`, {
      method: 'DELETE',
      credentials: 'include',
    })
    const result = await readStudioResponse(response, 'Could not delete this set.')
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    router.push('/studio/sets')
    router.refresh()
  }

  return (
    <div className="stack">
      <section className="panel stack">
        <h2>Photos</h2>
        {photos.length ? null : (
          <p className="meta">No photos on this set yet. Paid visits can stay photo-less.</p>
        )}
        <SetPhotoGrid
          items={photos.map((photo) => ({
            id: photo.key,
            media: photo,
          }))}
          disabled={pending}
          addInputId="add-photos"
          onReorder={(nextIds) => {
            setPhotos((current) =>
              nextIds
                .map((id) => current.find((photo) => photo.key === id))
                .filter((photo): photo is EditorPhoto => Boolean(photo)),
            )
          }}
          onRemove={(id) => {
            setPhotos((current) => {
              const removed = current.find((photo) => photo.key === id)
              if (removed?.file) {
                URL.revokeObjectURL(removed.url)
                objectUrlsRef.current = objectUrlsRef.current.filter((url) => url !== removed.url)
              }
              return current.filter((photo) => photo.key !== id)
            })
          }}
          onAddFiles={(files) => {
            const mediaError = validateStudioMediaFiles(files)
            if (mediaError) {
              setError(mediaError)
              return
            }
            setError('')
            setPhotos((current) => [
              ...current,
              ...files.map((file) => {
                const url = URL.createObjectURL(file)
                objectUrlsRef.current.push(url)
                return {
                  key: draftPhotoKey(file),
                  persistedId: null,
                  file,
                  url,
                  alt: isVideoFile(file) ? file.name || 'New clip' : file.name || 'New photo',
                  mimeType: file.type,
                  filename: file.name,
                  focalX: 50,
                  focalY: 50,
                  focalZoom: 1,
                }
              }),
            ])
          }}
          onSaveFraming={(id, framing: PhotoFraming) => {
            setPhotos((current) => current.map((photo) => (photo.key === id ? { ...photo, ...framing } : photo)))
            return true
          }}
          onAddError={setError}
        />
        <p className="meta">Tap a photo to adjust crop and zoom. Drag the grip to reorder. Slot 1 is the cover. Short MP4, MOV, or WebM clips from Camera Roll, up to 25 MB each.</p>
      </section>

      <section className="panel stack">
        <StudioSetVisibilityFields
          featuredInLookbook={featuredInLookbook}
          leiselsPick={leiselsPick}
          onFeaturedInLookbookChange={setFeaturedInLookbook}
          onLeiselsPickChange={setLeiselsPick}
          disabled={pending}
        />
      </section>

      <form id="edit-set-form" className="panel stack" onSubmit={saveFields}>
        <h2>Set details</h2>
        <div className="field">
          <label htmlFor="clientId">Client</label>
          <select id="clientId" value={clientId} onChange={(event) => setClientId(event.target.value)}>
            <option value="">Unassigned</option>
            {pickerClients.map((client) => (
              <option key={client.id} value={client.id}>
                {studioClientPickerLabel(client)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="title">Set title</label>
          <input
            id="title"
            value={title}
            autoCapitalize="sentences"
            onChange={(event) => setTitle(event.target.value)}
            required
          />
        </div>
        <div className="field date-field">
          <label htmlFor="completedAt">Date</label>
          <input
            id="completedAt"
            className="native-date-input"
            type="date"
            value={completedAt}
            onChange={(event) => setCompletedAt(event.target.value)}
            required
          />
        </div>
        <div className="money-row">
          <div className="field">
            <label htmlFor="price">Charged ($)</label>
            <input
              id="price"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              placeholder="Amount"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="tip">Tip ($)</label>
            <input
              id="tip"
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              placeholder="Amount"
              value={tip}
              onChange={(event) => setTip(event.target.value)}
            />
          </div>
        </div>
        <details className="set-more">
          <summary className="disclosure-toggle">
            More details
            <DisclosureChevron />
          </summary>
          <div className="stack">
            <div className="set-detail-row">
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
                    <option key={item} value={item}>
                      {nailTechniqueLabel(item)}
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
              }}
              disabled={pending}
            />
            <div className="field">
              <label htmlFor="notes">Leisel&apos;s notes</label>
              <textarea id="notes" rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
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
        {notice ? (
          <p className="notice" role="status" aria-live="polite">
            {notice}
          </p>
        ) : null}
        <button className="btn btn-primary" type="submit" disabled={saveChangesDisabled(dirty, pending)}>
          {pending ? 'Saving...' : 'Save changes'}
        </button>
        <StickySaveBar dirty={dirty} pending={pending} formId="edit-set-form" onDiscard={discardChanges} />
      </form>

      <section className="panel stack">
        <h2>Delete set</h2>
        <p className="meta">This removes the set from studio history and the Lookbook. Photos stay in the media library.</p>
        {confirmDelete ? (
          <div className="chip-row">
            <button
              className="btn btn-danger"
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
