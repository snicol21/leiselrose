import { PII_KEYS } from './constants'
import { parseStripSlices, type NailStripSlice } from './nail-strip-slice'

export type PublicPhoto = {
  url: string
  alt: string
  width?: number | null
  height?: number | null
  mimeType?: string | null
  filename?: string | null
}

export type PublicLookbookSet = {
  id: string
  title: string
  shape: string
  length: string
  technique: string
  colorTags: string[]
  vibeTags: string[]
  tags: string[]
  completedAt: string
  leiselsPick: boolean
  photos: PublicPhoto[]
  detailStrip?: PublicPhoto | null
  detailStripSlices?: NailStripSlice[] | null
}

export type PublicReceipt = {
  shareToken: string
  title: string
  shape: string
  length: string
  technique: string
  colorTags: string[]
  vibeTags: string[]
  completedAt: string
  priceCents: number
  aftercareTip: string
  photo: PublicPhoto | null
}

type MediaLike = {
  url?: string | null
  alt?: string | null
  width?: number | null
  height?: number | null
  filename?: string | null
  mimeType?: string | null
}

type SetLike = {
  id: string | number
  title?: string | null
  shape?: string | null
  length?: string | null
  technique?: string | null
  colorTags?: { tag?: string | null }[] | string[] | null
  vibeTags?: { tag?: string | null }[] | string[] | null
  tags?: string[] | null
  completedAt?: string | null
  leiselsPick?: boolean | null
  featuredInLookbook?: boolean | null
  priceCents?: number | null
  photos?: (MediaLike | string | number | null)[] | null
  detailStripImage?: MediaLike | string | number | null
  detailStripSlices?: unknown
  receiptShareToken?: string | null
}

export function mediaUrl(media: MediaLike | string | number | null | undefined): PublicPhoto | null {
  if (!media || typeof media === 'string' || typeof media === 'number') return null
  const url = media.url || (media.filename ? `/api/media/file/${media.filename}` : '')
  if (!url) return null
  return {
    url,
    alt: media.alt || 'Finished nail set by Leisel Rose',
    width: media.width,
    height: media.height,
    mimeType: media.mimeType || null,
    filename: media.filename || null,
  }
}

function tagsOf(value: SetLike['colorTags']): string[] {
  if (!value) return []
  return value
    .map((item) => (typeof item === 'string' ? item : item?.tag || ''))
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export type PublicShareSet = PublicLookbookSet & {
  sharePath: string
}

export function toPublicShareSet(doc: SetLike, sharePath?: string): PublicShareSet {
  const set = toPublicLookbookSet(doc)
  return {
    ...set,
    sharePath: sharePath || `/sets/${set.id}`,
  }
}

export function shareSetLeaksPrivateData(
  value: unknown,
  secrets: string[],
): string[] {
  const serialized = JSON.stringify(value).toLowerCase()
  return secrets.filter((secret) => secret && serialized.includes(secret.toLowerCase()))
}

export function toPublicLookbookSet(doc: SetLike): PublicLookbookSet {
  const photos = (doc.photos || [])
    .map((photo) => mediaUrl(photo))
    .filter((photo): photo is PublicPhoto => Boolean(photo))

  return {
    id: String(doc.id),
    title: doc.title || 'Untitled set',
    shape: doc.shape || '',
    length: doc.length || '',
    technique: doc.technique || '',
    colorTags: tagsOf(doc.colorTags),
    vibeTags: tagsOf(doc.vibeTags),
    tags: (doc.tags || []).map((tag) => String(tag).trim()).filter(Boolean),
    completedAt: doc.completedAt || '',
    leiselsPick: Boolean(doc.leiselsPick),
    photos,
    detailStrip: mediaUrl(doc.detailStripImage),
    detailStripSlices: parseStripSlices(doc.detailStripSlices),
  }
}

export function toPublicReceipt(doc: SetLike, aftercareTip: string): PublicReceipt {
  const photos = (doc.photos || [])
    .map((photo) => mediaUrl(photo))
    .filter((photo): photo is PublicPhoto => Boolean(photo))

  return {
    shareToken: doc.receiptShareToken || '',
    title: doc.title || 'Your set',
    shape: doc.shape || '',
    length: doc.length || '',
    technique: doc.technique || '',
    colorTags: tagsOf(doc.colorTags),
    vibeTags: tagsOf(doc.vibeTags),
    completedAt: doc.completedAt || '',
    priceCents: doc.priceCents || 0,
    aftercareTip,
    photo: photos[0] || null,
  }
}

export function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys)
    return keys
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      keys.add(key)
      collectKeys(nested, keys)
    }
  }
  return keys
}

export function findPiiLeaks(value: unknown): string[] {
  const keys = collectKeys(value)
  return PII_KEYS.filter((key) => keys.has(key))
}

export function assertNoPii(value: unknown, label = 'payload'): void {
  const leaks = findPiiLeaks(value)
  if (leaks.length > 0) {
    throw new Error(`${label} leaked PII fields: ${leaks.join(', ')}`)
  }
}

export function looksLikeStreetAddress(text: string): boolean {
  return /\b\d{1,6}\s+[A-Za-z0-9.'-]+\s+(street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|way)\b/i.test(
    text,
  )
}
