import { readFile } from 'node:fs/promises'
import path from 'node:path'
import type { Payload } from 'payload'
import { isVideoMedia } from './media'
import { generateNailStripFromImages } from './nail-strip-server'
import type { NailStripSlice } from './nail-strip-slice'
import { parseStripSlices } from './nail-strip-slice'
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
  return 'Nail detection hit a temporary error. Please try again.'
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

export async function markDetailStripGenerating(payload: Payload, setId: number | string): Promise<void> {
  await payload.update({
    collection: 'nail-sets',
    id: setId,
    overrideAccess: true,
    data: { detailStripStatus: 'generating' },
  })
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
      mediaId: relationId(set.detailStripImage),
    }
  }

  await markDetailStripGenerating(payload, setId)

  try {
    let candidates = stillPhotoMedia(set)
    if (options.photoId != null) {
      candidates = candidates.filter((media) => media.id === options.photoId)
      if (!candidates.length) {
        throw new Error('Choose a still photo from this set.')
      }
    }
    if (!candidates.length) {
      throw new Error('Add a still photo before generating a close-up strip.')
    }

    const buffers: Buffer[] = []
    for (const media of candidates) {
      const bytes = await readMediaBytes(media, isVideoMedia(media))
      if (bytes) buffers.push(bytes)
    }
    if (!buffers.length) {
      throw new Error('Could not read the set photos.')
    }

    const generated = await generateNailStripFromImages(buffers)
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: `${set.title} close-up nail strip by Leisel Rose` },
      file: {
        data: generated.png,
        mimetype: 'image/png',
        name: `nail-strip-${set.id}.png`,
        size: generated.png.length,
      },
    })

    await payload.update({
      collection: 'nail-sets',
      id: setId,
      overrideAccess: true,
      data: {
        detailStripImage: media.id,
        detailStripSlices: generated.slices,
        detailStripStatus: 'ready',
        detailStripManual: false,
      },
    })

    return {
      status: 'ready',
      slices: generated.slices,
      mediaId: media.id,
    }
  } catch (error) {
    console.error('[detail-strip] generation failed:', {
      setId,
      name: error instanceof Error ? error.name : undefined,
      message: error instanceof Error ? error.message : String(error),
    })
    const message = friendlyStripError(error)
    await payload.update({
      collection: 'nail-sets',
      id: setId,
      overrideAccess: true,
      data: { detailStripStatus: 'failed' },
    })
    return { status: 'failed', message }
  }
}
