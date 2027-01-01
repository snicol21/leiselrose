import type { Payload } from 'payload'
import { ensureMediaRendition, mediaNeedsRenditionRepair } from './ensure-media-rendition'
import type { Media } from '@/payload-types'

export type MediaRenditionBackfillCounts = {
  scanned: number
  generated: number
  keptOriginal: number
  skipped: number
  failed: number
  remaining: number
}

async function videoDocs(payload: Payload): Promise<Media[]> {
  const result = await payload.find({
    collection: 'media',
    overrideAccess: true,
    limit: 1000,
    pagination: false,
    depth: 0,
    sort: 'id',
    where: {
      mimeType: {
        in: ['video/mp4', 'video/quicktime', 'video/webm'],
      },
    },
  })
  return result.docs as Media[]
}

export async function countMediaMissingRenditions(payload: Payload): Promise<number> {
  const docs = await videoDocs(payload)
  const flags = await Promise.all(docs.map((doc) => mediaNeedsRenditionRepair(doc)))
  return flags.filter(Boolean).length
}

export async function backfillMediaRenditions(
  payload: Payload,
  options?: { limit?: number },
): Promise<MediaRenditionBackfillCounts> {
  const limit = Math.max(1, Math.min(options?.limit ?? 1000, 1000))
  const docs = await videoDocs(payload)
  const counts: MediaRenditionBackfillCounts = {
    scanned: 0,
    generated: 0,
    keptOriginal: 0,
    skipped: 0,
    failed: 0,
    remaining: 0,
  }

  for (const doc of docs) {
    if (!(await mediaNeedsRenditionRepair(doc))) {
      counts.skipped += 1
      continue
    }
    if (counts.generated + counts.keptOriginal + counts.failed >= limit) {
      counts.remaining += 1
      continue
    }

    counts.scanned += 1
    try {
      const ensured = await ensureMediaRendition(payload, doc)
      if (ensured.generated) counts.generated += 1
      else if (ensured.keptOriginal) counts.keptOriginal += 1
      else if (ensured.skipped) counts.skipped += 1
      else {
        counts.failed += 1
        payload.logger.warn(`Could not build a rendition for media ${doc.id}`)
      }
      if (await mediaNeedsRenditionRepair(ensured.media)) counts.remaining += 1
    } catch (error) {
      counts.failed += 1
      payload.logger.warn({
        err: error,
        msg: `Rendition backfill failed for media ${doc.id}`,
      })
    }
  }

  return counts
}
