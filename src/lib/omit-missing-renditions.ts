import { mediaFileExists } from './media-file-exists'
import type { PublicLookbookSet, PublicPhoto, PublicReceipt, PublicShareSet } from './privacy'

function renditionFilenameOf(photo: PublicPhoto): string | null {
  if (photo.renditionFilename) return photo.renditionFilename
  const url = photo.renditionUrl
  if (!url) return null
  const clean = url.split('?')[0]?.split('#')[0] || ''
  return clean.split('/').pop() || null
}

function withoutRendition(photo: PublicPhoto): PublicPhoto {
  return {
    ...photo,
    renditionUrl: null,
    renditionFilename: null,
    renditionFilesize: null,
    renditionWidth: null,
    renditionHeight: null,
  }
}

export async function omitMissingPhotoRendition(photo: PublicPhoto): Promise<PublicPhoto> {
  const filename = renditionFilenameOf(photo)
  if (!filename) return photo
  if (await mediaFileExists(filename)) return photo
  return withoutRendition(photo)
}

export async function omitMissingSetRenditions<T extends PublicLookbookSet | PublicShareSet>(set: T): Promise<T> {
  const photos = await Promise.all(set.photos.map((photo) => omitMissingPhotoRendition(photo)))
  return { ...set, photos }
}

export async function omitMissingLookbookRenditions(sets: PublicLookbookSet[]): Promise<PublicLookbookSet[]> {
  return Promise.all(sets.map((set) => omitMissingSetRenditions(set)))
}

export async function omitMissingReceiptRendition(receipt: PublicReceipt): Promise<PublicReceipt> {
  if (!receipt.photo) return receipt
  return { ...receipt, photo: await omitMissingPhotoRendition(receipt.photo) }
}
