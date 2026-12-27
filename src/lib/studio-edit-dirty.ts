import { normalizePhotoFraming, type PhotoFramingLike } from './photo-framing'
import { tagKey } from './set-tags'

export type StudioSetDetailsDraft = {
  title: string
  notes: string
  completedAt: string
  shape: string
  length: string
  technique: string
  tags: string[]
  colorTags: string[]
  vibeTags: string[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: string
  price: string
  tip: string
}

export type StudioEditPhotoDraft = PhotoFramingLike & {
  key: string
  persistedId: number | null
  alt?: string | null
}

export type StudioClientEditDraft = {
  firstName: string
  lastName: string
  phone: string
  email: string
  smsOptIn: boolean
}

export type StudioAppointmentEditDraft = {
  scheduledFor: string
  plannedStyle: string
  notes: string
}

function sortedStudioTags(tags: string[]): string[] {
  return [...tags].sort()
}

function sortedFreeformTags(tags: string[]): string[] {
  return [...tags].map((tag) => tagKey(tag)).filter(Boolean).sort()
}

export function studioSetDetailsSnapshot(values: StudioSetDetailsDraft): string {
  return JSON.stringify({
    title: values.title,
    notes: values.notes,
    completedAt: values.completedAt,
    shape: values.shape,
    length: values.length,
    technique: values.technique,
    tags: sortedStudioTags(values.tags),
    colorTags: sortedFreeformTags(values.colorTags),
    vibeTags: sortedFreeformTags(values.vibeTags),
    featuredInLookbook: values.featuredInLookbook,
    leiselsPick: values.leiselsPick,
    clientId: values.clientId,
    price: values.price,
    tip: values.tip,
  })
}

export function studioSetPhotosSnapshot(photos: StudioEditPhotoDraft[]): string {
  return JSON.stringify(
    photos.map((photo) => {
      const framing = normalizePhotoFraming(photo)
      return {
        id: photo.persistedId ?? `draft:${photo.key}`,
        alt: photo.alt || '',
        focalX: framing.focalX,
        focalY: framing.focalY,
        focalZoom: framing.focalZoom,
      }
    }),
  )
}

export function studioClientEditSnapshot(values: StudioClientEditDraft): string {
  return JSON.stringify({
    firstName: values.firstName,
    lastName: values.lastName,
    phone: values.phone,
    email: values.email,
    smsOptIn: values.smsOptIn,
  })
}

export function studioAppointmentEditSnapshot(values: StudioAppointmentEditDraft): string {
  return JSON.stringify({
    scheduledFor: values.scheduledFor,
    plannedStyle: values.plannedStyle,
    notes: values.notes,
  })
}

export function studioSnapshotsAreDirty(saved: string, current: string): boolean {
  return saved !== current
}

export function studioSetEditIsDirty(
  savedDetails: string,
  currentDetails: string,
  savedPhotos: string,
  currentPhotos: string,
): boolean {
  return studioSnapshotsAreDirty(savedDetails, currentDetails) || studioSnapshotsAreDirty(savedPhotos, currentPhotos)
}

export function saveChangesDisabled(isDirty: boolean, isSaving: boolean): boolean {
  return !isDirty || isSaving
}
