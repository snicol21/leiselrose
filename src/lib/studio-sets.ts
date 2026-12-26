import {
  isNailLength,
  isNailSetTag,
  isNailShape,
  isNailTechnique,
  type NailLength,
  type NailSetTag,
  type NailShape,
  type NailTechnique,
} from './constants'
import { getFullName } from './names'
import { parseStripSlices, type NailStripSlice } from './nail-strip-slice'
import { parseDetailStripTiles, type DetailStripTile } from './nail-strip-tiles'
import { mediaUrl, type PublicPhoto } from './privacy'
import type { Media, NailSet, User } from '@/payload-types'

export type DetailStripStatus = 'idle' | 'generating' | 'ready' | 'failed'

export type StudioPhoto = PublicPhoto & { id: number }

export type StudioSetRecord = {
  id: number
  title: string
  notes: string
  completedAt: string
  shape: NailShape | ''
  length: NailLength | ''
  technique: NailTechnique | ''
  tags: NailSetTag[]
  colorTags: string[]
  vibeTags: string[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  clientName: string | null
  priceCents: number
  tipCents: number
  photos: StudioPhoto[]
  detailStrip: StudioPhoto | null
  detailStripStatus: DetailStripStatus
  detailStripManual: boolean
  detailStripSlices: NailStripSlice[] | null
  detailStripTiles: DetailStripTile[] | null
  detailStripStartedAt: string | null
  updatedAt: string
  receiptShareToken: string | null
}

export type ClientHistoryMetrics = {
  totalVisits: number
  totalReceivedCents: number
  lastVisitAt: string | null
}

export type ParsedSetUpdate = {
  title: string
  notes: string
  completedAt: string
  shape: NailShape | null
  length: NailLength | null
  technique: NailTechnique | null
  tags: NailSetTag[]
  colorTags: { tag: string }[]
  vibeTags: { tag: string }[]
  featuredInLookbook: boolean
  leiselsPick: boolean
  clientId: number | null
  priceCents: number
  tipCents: number
}

export function dollarsToCents(value: unknown): number | null {
  if (value === '' || value == null) return 0
  const amount = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isFinite(amount) || amount < 0) return null
  return Math.round(amount * 100)
}

export function centsToDollarsInput(cents: number | null | undefined): string {
  const safe = Math.max(0, Math.round(cents || 0))
  if (!safe) return ''
  return (safe / 100).toFixed(2)
}

export function toDateInputValue(value: string | Date | null | undefined): string {
  if (!value) return ''
  const date = typeof value === 'string' ? new Date(value) : value
  if (Number.isNaN(date.getTime())) return ''
  return date.toISOString().slice(0, 10)
}

export function todayLocalDateInputValue(now = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function freeformTagsOf(
  value: NailSet['colorTags'] | NailSet['vibeTags'] | string[] | null | undefined,
): string[] {
  if (!value) return []
  return value
    .map((item) => (typeof item === 'string' ? item : item?.tag || ''))
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function parseFreeformTags(value: unknown): { tag: string }[] {
  if (value == null || value === '') return []
  const parts = Array.isArray(value)
    ? value.map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object' && 'tag' in item) return String((item as { tag: unknown }).tag || '')
        return ''
      })
    : String(value).split(',')
  return parts
    .map((tag) => tag.trim())
    .filter(Boolean)
    .map((tag) => ({ tag }))
}

export function joinFreeformTags(tags: string[]): string {
  return tags.join(', ')
}

export function fromDateInputValue(value: string): string | null {
  const trimmed = value.trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null
  const date = new Date(`${trimmed}T12:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString()
}

export function relationId(value: unknown): number | null {
  if (value == null || value === '') return null
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))) return Number(value)
  if (typeof value === 'object' && value && 'id' in value) {
    return relationId((value as { id: unknown }).id)
  }
  return null
}

export function photoIdsOf(set: Pick<NailSet, 'photos'>): number[] {
  return (set.photos || [])
    .map((photo) => relationId(photo))
    .filter((id): id is number => id != null)
}

export function studioStripOf(set: Pick<NailSet, 'detailStripImage'>): StudioPhoto | null {
  const id = relationId(set.detailStripImage)
  const media = mediaUrl(typeof set.detailStripImage === 'object' ? (set.detailStripImage as Media) : null)
  if (id == null || !media) return null
  return { id, ...media }
}

export function studioPhotosOf(set: Pick<NailSet, 'photos'>): StudioPhoto[] {
  const photos: StudioPhoto[] = []
  for (const photo of set.photos || []) {
    const id = relationId(photo)
    const media = mediaUrl(typeof photo === 'object' ? (photo as Media) : null)
    if (id == null || !media) continue
    photos.push({ id, ...media })
  }
  return photos
}

export function clientNameOf(set: Pick<NailSet, 'client'>): string | null {
  if (set.client && typeof set.client === 'object') {
    return getFullName(set.client as User) || (set.client as User).displayName || null
  }
  return null
}

export function toStudioSetRecord(set: NailSet): StudioSetRecord {
  return {
    id: set.id,
    title: set.title,
    notes: set.notes || '',
    completedAt: set.completedAt,
    shape: set.shape || '',
    length: set.length || '',
    technique: set.technique || '',
    tags: (set.tags || []).filter(isNailSetTag),
    colorTags: freeformTagsOf(set.colorTags),
    vibeTags: freeformTagsOf(set.vibeTags),
    featuredInLookbook: Boolean(set.featuredInLookbook),
    leiselsPick: Boolean(set.leiselsPick),
    clientId: relationId(set.client),
    clientName: clientNameOf(set),
    priceCents: set.priceCents || 0,
    tipCents: set.tipCents || 0,
    photos: studioPhotosOf(set),
    detailStrip: studioStripOf(set),
    detailStripStatus: studioStripStatusOf(set.detailStripStatus),
    detailStripManual: Boolean(set.detailStripManual),
    detailStripSlices: parseStripSlices(set.detailStripSlices),
    detailStripTiles: parseDetailStripTiles(set.detailStripTiles),
    detailStripStartedAt: set.detailStripStartedAt || null,
    updatedAt: set.updatedAt,
    receiptShareToken: set.receiptShareToken || null,
  }
}

export function studioStripStatusOf(value: unknown): DetailStripStatus {
  if (value === 'generating' || value === 'ready' || value === 'failed' || value === 'idle') return value
  return 'idle'
}

export function clientHistoryMetrics(
  sets: Array<{ completedAt: string; priceCents?: number | null; tipCents?: number | null }>,
): ClientHistoryMetrics {
  const sorted = [...sets].sort(
    (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  )
  return {
    totalVisits: sets.length,
    totalReceivedCents: sets.reduce(
      (sum, set) => sum + Math.max(0, set.priceCents || 0) + Math.max(0, set.tipCents || 0),
      0,
    ),
    lastVisitAt: sorted[0]?.completedAt || null,
  }
}

export function parseTagsInput(value: unknown): NailSetTag[] | null {
  if (!Array.isArray(value)) return null
  const tags = value.map((tag) => String(tag)).filter(isNailSetTag)
  return tags
}

export function parseSetUpdate(body: Record<string, unknown>): { data?: ParsedSetUpdate; error?: string } {
  const title = String(body.title || '').trim()
  if (!title) return { error: 'A set title is required.' }

  const completedAt = fromDateInputValue(String(body.completedAt || body.performedAt || ''))
  if (!completedAt) return { error: 'Choose a valid visit date.' }

  const tags = parseTagsInput(body.tags ?? [])
  if (!tags) return { error: 'Choose studio tags from the existing list.' }

  const shapeRaw = String(body.shape || '').trim()
  if (shapeRaw && !isNailShape(shapeRaw)) return { error: 'Choose a valid shape.' }
  const lengthRaw = String(body.length || '').trim()
  if (lengthRaw && !isNailLength(lengthRaw)) return { error: 'Choose a valid length.' }
  const techniqueRaw = String(body.technique || '').trim()
  if (techniqueRaw && !isNailTechnique(techniqueRaw)) return { error: 'Choose a valid technique.' }

  const clientRaw = body.clientId
  let clientId: number | null = null
  if (clientRaw !== undefined && clientRaw !== null && String(clientRaw).trim() !== '') {
    clientId = relationId(clientRaw)
    if (clientId == null) return { error: 'Choose a valid client, or leave the client unassigned.' }
  }

  const priceSource = body.price !== undefined ? body.price : body.amountReceived
  const priceCents =
    body.priceCents !== undefined && body.price === undefined && body.amountReceived === undefined
      ? Number(body.priceCents)
      : dollarsToCents(priceSource ?? 0)
  if (priceCents == null || !Number.isFinite(priceCents) || priceCents < 0) {
    return { error: 'Enter the charged amount in dollars.' }
  }

  const tipSource = body.tip
  const tipCents =
    body.tipCents !== undefined && body.tip === undefined ? Number(body.tipCents) : dollarsToCents(tipSource ?? 0)
  if (tipCents == null || !Number.isFinite(tipCents) || tipCents < 0) {
    return { error: 'Enter the tip in dollars.' }
  }

  return {
    data: {
      title,
      notes: String(body.notes || ''),
      completedAt,
      shape: shapeRaw ? (shapeRaw as NailShape) : null,
      length: lengthRaw ? (lengthRaw as NailLength) : null,
      technique: techniqueRaw ? (techniqueRaw as NailTechnique) : null,
      tags,
      colorTags: parseFreeformTags(body.colorTags),
      vibeTags: parseFreeformTags(body.vibeTags),
      featuredInLookbook: Boolean(body.featuredInLookbook),
      leiselsPick: Boolean(body.leiselsPick),
      clientId,
      priceCents: Math.round(priceCents),
      tipCents: Math.round(tipCents),
    },
  }
}

const TAGS_ONLY_PATCH_KEYS = new Set(['tags', 'colorTags', 'vibeTags'])

export function isTagsOnlyPatch(body: Record<string, unknown>): boolean {
  const keys = Object.keys(body)
  return keys.length > 0 && keys.every((key) => TAGS_ONLY_PATCH_KEYS.has(key))
}

export function parseTagsOnlyPatch(body: Record<string, unknown>): {
  data?: {
    tags?: NailSetTag[]
    colorTags?: { tag: string }[]
    vibeTags?: { tag: string }[]
  }
  error?: string
} {
  const data: {
    tags?: NailSetTag[]
    colorTags?: { tag: string }[]
    vibeTags?: { tag: string }[]
  } = {}

  if (Object.prototype.hasOwnProperty.call(body, 'tags')) {
    const tags = parseTagsInput(body.tags)
    if (!tags) return { error: 'Choose studio tags from the existing list.' }
    data.tags = tags
  }
  if (Object.prototype.hasOwnProperty.call(body, 'colorTags')) {
    data.colorTags = parseFreeformTags(body.colorTags)
  }
  if (Object.prototype.hasOwnProperty.call(body, 'vibeTags')) {
    data.vibeTags = parseFreeformTags(body.vibeTags)
  }
  if (!Object.keys(data).length) return { error: 'Choose tags to update.' }
  return { data }
}

export function reorderPhotoIds(current: number[], next: unknown): number[] | null {
  if (!Array.isArray(next)) return null
  const ids = next.map((value) => relationId(value)).filter((id): id is number => id != null)
  if (ids.length !== current.length) return null
  const currentSet = new Set(current)
  if (ids.some((id) => !currentSet.has(id))) return null
  if (new Set(ids).size !== ids.length) return null
  return ids
}

export function movePhoto(ids: number[], photoId: number, direction: 'left' | 'right' | 'cover'): number[] {
  const index = ids.indexOf(photoId)
  if (index < 0) return ids
  if (direction === 'cover') {
    if (index === 0) return ids
    return [photoId, ...ids.filter((id) => id !== photoId)]
  }
  const swapWith = direction === 'left' ? index - 1 : index + 1
  if (swapWith < 0 || swapWith >= ids.length) return ids
  const next = [...ids]
  ;[next[index], next[swapWith]] = [next[swapWith], next[index]]
  return next
}
