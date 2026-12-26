import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Payload } from 'payload'
import { isVideoMedia } from './media'
import {
  compositeNailStripFromTiles,
  detailStripTilesFromDetectedNails,
  generateNailStripFromImages,
} from './nail-strip-server'
import type { NailStripSlice } from './nail-strip-slice'
import { parseStripSlices } from './nail-strip-slice'
import {
  DETAIL_STRIP_TILE_MAX,
  DETAIL_STRIP_TILE_MIN,
  detailStripFailureStatus,
  isDetailStripGeneratingStale,
  parseDetailStripTiles,
  resolveDetailStripTilePhotoIndex,
  type DetailStripTile,
} from './nail-strip-tiles'
import { photoIdsOf, relationId } from './studio-sets'
import type { Media, NailSet } from '@/payload-types'

export type DetailStripStatus = 'idle' | 'generating' | 'ready' | 'failed'

export type DetailStripGenerateOptions = {
  photoId?: number | null
  force?: boolean
}

export type DetailStripGenerateResult = {
  status: DetailStripStatus
  skipped?: boolean
  message?: string
  slices?: NailStripSlice[] | null
  tiles?: DetailStripTile[] | null
  mediaId?: number | null
}

export function friendlyStripError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '')
  const cleaned = raw.replace(/\u001b\[[0-9;]*m/g, '').replace(/\s+/g, ' ').trim()
  if (/credit card|credits|billing|quota|402|payment required|insufficient/i.test(cleaned)) {
    return 'AI Gateway needs credits or a billing method enabled on Vercel before nail detection can run.'
  }
  if (/unauthenticated|AI_GATEWAY_API_KEY|VERCEL_OIDC_TOKEN|api key|401|403/i.test(cleaned)) {
    return 'Nail detection is not configured. Add an AI Gateway or Gemini API key on Vercel.'
  }
  if (/could not detect clear nails|need at least 2 clear nail/i.test(cleaned)) {
    return 'Could not detect clear nails. Try a sharper front-facing photo of the finished set.'
  }
  if (/choose between 1 and 5 nail tiles|each tile needs a still photo/i.test(cleaned)) {
    return cleaned
  }
  return 'Nail detection hit a temporary error. Please try again.'
}

export function friendlyTileRenderError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error || '')
  const cleaned = raw.replace(/\u001b\[[0-9;]*m/g, '').replace(/\s+/g, ' ').trim()
  if (/choose between 1 and 5 nail tiles/i.test(cleaned)) {
    return 'Choose between 1 and 5 nail tiles.'
  }
  if (/each tile needs a still photo|could not read/i.test(cleaned)) {
    return 'Could not read the set photos for those tiles.'
  }
  return 'Could not save the edited nail strip. Please try again.'
}

function appOrigin(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '')
}

async function readMediaBytes(media: Media, preferPoster = false): Promise<Buffer | null> {
  const posterUrl = preferPoster ? media.sizes?.card?.url || media.thumbnailURL || media.sizes?.thumb?.url : null
  const posterName = preferPoster ? media.sizes?.card?.filename || media.sizes?.thumb?.filename : null
  const url = posterUrl || media.url
  const filename = posterName || media.filename

  if (filename) {
    try {
      return await readFile(path.join(process.cwd(), 'media', filename))
    } catch {
      // Fall through to URL fetch when the file lives on Vercel Blob.
    }
  }

  if (!url) return null
  const absolute = url.startsWith('http') ? url : `${appOrigin()}${url.startsWith('/') ? url : `/${url}`}`
  try {
    const response = await fetch(absolute)
    if (!response.ok) return null
    return Buffer.from(await response.arrayBuffer())
  } catch {
    return null
  }
}

export function stillPhotoMedia(set: NailSet): Media[] {
  const photos: Media[] = []
  for (const photo of set.photos || []) {
    if (!photo || typeof photo !== 'object') continue
    const media = photo as Media
    if (!isVideoMedia(media)) {
      photos.push(media)
      continue
    }
    if (media.sizes?.card?.url || media.thumbnailURL || media.sizes?.thumb?.url) {
      photos.push(media)
    }
  }
  return photos
}

export function setHasStillPhotos(set: NailSet): boolean {
  return stillPhotoMedia(set).length > 0
}

export function shouldAutoGenerateStrip(set: NailSet, photosChanged: boolean): boolean {
  if (set.detailStripManual) return false
  if (!setHasStillPhotos(set) && photoIdsOf(set).length === 0) return false
  if (!set.detailStripImage) return true
  return photosChanged
}

export function detailStripGeneratingData() {
  return {
    detailStripStatus: 'generating' as const,
    detailStripStartedAt: new Date().toISOString(),
  }
}

export function isSetDetailStripGeneratingStale(set: Pick<NailSet, 'detailStripStatus' | 'detailStripStartedAt' | 'updatedAt'>): boolean {
  return isDetailStripGeneratingStale(set.detailStripStatus, set.detailStripStartedAt, set.updatedAt)
}

async function loadSet(payload: Payload, setId: number | string): Promise<NailSet | null> {
  try {
    return (await payload.findByID({
      collection: 'nail-sets',
      id: setId,
      overrideAccess: true,
      depth: 1,
    })) as NailSet
  } catch {
    return null
  }
}

async function recoverDetailStripAfterError(
  payload: Payload,
  setId: number | string,
  hadStrip: boolean,
): Promise<DetailStripStatus> {
  const status = detailStripFailureStatus(hadStrip)
  try {
    await payload.update({
      collection: 'nail-sets',
      id: setId,
      overrideAccess: true,
      data: {
        detailStripStatus: status,
        detailStripStartedAt: null,
      },
    })
  } catch (error) {
    console.error('[detail-strip] failed to clear generating status:', {
      setId,
      message: error instanceof Error ? error.message : String(error),
    })
  }
  return status
}

async function storeGeneratedStrip(
  payload: Payload,
  set: NailSet,
  png: Buffer,
  slices: NailStripSlice[],
  tiles: DetailStripTile[] | null,
): Promise<number> {
  const media = await payload.create({
    collection: 'media',
    overrideAccess: true,
    data: { alt: `${set.title} close-up nail strip by Leisel Rose` },
    file: {
      data: png,
      mimetype: 'image/png',
      name: `nail-strip-${set.id}.png`,
      size: png.length,
    },
  })

  await payload.update({
    collection: 'nail-sets',
    id: set.id,
    overrideAccess: true,
    data: {
      detailStripImage: media.id,
      detailStripSlices: slices,
      detailStripTiles: tiles,
      detailStripStatus: 'ready',
      detailStripManual: false,
      detailStripStartedAt: null,
    },
  })

  return media.id
}

export async function markDetailStripGenerating(payload: Payload, setId: number | string): Promise<void> {
  await payload.update({
    collection: 'nail-sets',
    id: setId,
    overrideAccess: true,
    data: detailStripGeneratingData(),
  })
}

type LoadedStillPhoto = {
  media: Media
  bytes: Buffer
  stillIndex: number
}

async function loadStillPhotoBuffers(
  set: NailSet,
  photoId?: number | null,
): Promise<LoadedStillPhoto[]> {
  const stills = stillPhotoMedia(set)
  const loaded: LoadedStillPhoto[] = []
  for (let stillIndex = 0; stillIndex < stills.length; stillIndex += 1) {
    const media = stills[stillIndex]
    if (!media) continue
    if (photoId != null && media.id !== photoId) continue
    const bytes = await readMediaBytes(media, isVideoMedia(media))
    if (bytes) loaded.push({ media, bytes, stillIndex })
  }
  return loaded
}

export async function generateAndStoreDetailStrip(
  payload: Payload,
  setId: number | string,
  options: DetailStripGenerateOptions = {},
): Promise<DetailStripGenerateResult> {
  const set = await loadSet(payload, setId)
  if (!set) return { status: 'failed', message: 'Set not found.' }

  if (set.detailStripManual && !options.force) {
    return {
      status: (set.detailStripStatus as DetailStripStatus) || 'ready',
      skipped: true,
      message: 'This strip was uploaded manually.',
      slices: parseStripSlices(set.detailStripSlices),
      tiles: parseDetailStripTiles(set.detailStripTiles),
      mediaId: relationId(set.detailStripImage),
    }
  }

  const hadStrip = Boolean(relationId(set.detailStripImage) || set.detailStripImage)
  await markDetailStripGenerating(payload, setId)

  try {
    const stills = stillPhotoMedia(set)
    if (options.photoId != null && !stills.some((media) => media.id === options.photoId)) {
      throw new Error('Choose a still photo from this set.')
    }
    if (!stills.length) {
      throw new Error('Add a still photo before generating a close-up strip.')
    }
    const loaded = await loadStillPhotoBuffers(set, options.photoId)
    if (!loaded.length) {
      throw new Error('Could not read the set photos.')
    }

    const buffers = loaded.map((item) => item.bytes)
    const generated = await generateNailStripFromImages(buffers)
    const tiles = await detailStripTilesFromDetectedNails(
      buffers,
      generated.nails,
      loaded.map((item) => ({ photoIndex: item.stillIndex, photoId: item.media.id })),
    )
    const mediaId = await storeGeneratedStrip(payload, set, generated.png, generated.slices, tiles)

    return {
      status: 'ready',
      slices: generated.slices,
      tiles,
      mediaId,
    }
  } catch (error) {
    console.error('[detail-strip] generation failed:', {
      setId,
      name: error instanceof Error ? error.name : undefined,
      message: error instanceof Error ? error.message : String(error),
    })
    const message = friendlyStripError(error)
    await recoverDetailStripAfterError(payload, setId, hadStrip)
    return { status: 'failed', message }
  }
}

export async function renderAndStoreDetailStripFromTiles(
  payload: Payload,
  setId: number | string,
  tilesInput: unknown,
): Promise<DetailStripGenerateResult> {
  const set = await loadSet(payload, setId)
  if (!set) return { status: 'failed', message: 'Set not found.' }

  const tiles = parseDetailStripTiles(tilesInput)
  if (!tiles) {
    return { status: 'failed', message: 'Choose between 1 and 5 nail tiles.' }
  }

  const hadStrip = Boolean(relationId(set.detailStripImage) || set.detailStripImage)
  await markDetailStripGenerating(payload, setId)

  try {
    const stills = stillPhotoMedia(set)
    if (!stills.length) {
      throw new Error('Add a still photo before generating a close-up strip.')
    }

    const loaded = await loadStillPhotoBuffers(set)
    if (!loaded.length) {
      throw new Error('Could not read the set photos.')
    }

    const photoByStillIndex = new Map(loaded.map((item) => [item.stillIndex, item]))
    const buffers: Buffer[] = []
    const renderTiles: DetailStripTile[] = []
    for (const tile of tiles) {
      const stillIndex = resolveDetailStripTilePhotoIndex(
        tile,
        stills.map((media) => ({ id: media.id })),
      )
      const loadedPhoto = photoByStillIndex.get(stillIndex)
      if (!loadedPhoto) {
        throw new Error('Each tile needs a still photo from this set.')
      }
      buffers.push(loadedPhoto.bytes)
      renderTiles.push({
        ...tile,
        photoIndex: buffers.length - 1,
        photoId: loadedPhoto.media.id,
      })
    }

    if (renderTiles.length < DETAIL_STRIP_TILE_MIN || renderTiles.length > DETAIL_STRIP_TILE_MAX) {
      throw new Error('Choose between 1 and 5 nail tiles.')
    }

    const generated = await compositeNailStripFromTiles(buffers, renderTiles)
    const savedTiles = tiles.map((tile) => {
      const stillIndex = resolveDetailStripTilePhotoIndex(
        tile,
        stills.map((media) => ({ id: media.id })),
      )
      const media = stills[stillIndex]
      return {
        ...tile,
        photoIndex: stillIndex,
        photoId: media?.id ?? tile.photoId,
      }
    })
    const mediaId = await storeGeneratedStrip(payload, set, generated.png, generated.slices, savedTiles)

    return {
      status: 'ready',
      slices: generated.slices,
      tiles: savedTiles,
      mediaId,
    }
  } catch (error) {
    console.error('[detail-strip] tile render failed:', {
      setId,
      name: error instanceof Error ? error.name : undefined,
      message: error instanceof Error ? error.message : String(error),
    })
    const message = friendlyTileRenderError(error)
    await recoverDetailStripAfterError(payload, setId, hadStrip)
    return { status: 'failed', message }
  }
}
