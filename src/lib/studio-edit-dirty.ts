import { normalizePhotoFraming, type PhotoFramingLike } from './photo-framing'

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
}

export function studioSetDetailsSnapshot(values: StudioSetDetailsDraft): string {
  return JSON.stringify(values)
}

export function studioSetPhotosSnapshot(photos: StudioEditPhotoDraft[]): string {
  return JSON.stringify(
    photos.map((photo) => {
      const framing = normalizePhotoFraming(photo)
      return {
        id: photo.persistedId ?? `draft:${photo.key}`,
        focalX: framing.focalX,
        focalY: framing.focalY,
        focalZoom: framing.focalZoom,
      }
    }),
  )
}

export function studioSetEditIsDirty(
  savedDetails: string,
  currentDetails: string,
  savedPhotos: string,
  currentPhotos: string,
): boolean {
  return savedDetails !== currentDetails || savedPhotos !== currentPhotos
}
