import type { Payload } from 'payload'
import { ensureMediaPlaceholder, mediaNeedsPlaceholderWork } from './ensure-media-placeholder'
import type { Media } from '@/payload-types'

export type MediaPlaceholderBackfillCounts = {
  scanned: number
  placeholdersGenerated: number
  postersGenerated: number
  skipped: number
  failed: number
  remaining: number
}

export async function countMediaMissingPlaceholders(payload: Payload): Promise<number> {
  const result = await payload.find({
    collection: 'media',
    overrideAccess: true,
    limit: 1000,
    pagination: false,
    depth: 0,
  })
  return (result.docs as Media[]).filter((doc) => mediaNeedsPlaceholderWork(doc)).length
}

export async function backfillMediaPlaceholders(
  payload: Payload,
  options?: { limit?: number },
): Promise<MediaPlaceholderBackfillCounts> {
  const limit = Math.max(1, Math.min(options?.limit ?? 1000, 1000))
  const result = await payload.find({
    collection: 'media',
    overrideAccess: true,
    limit: 1000,
    pagination: false,
    depth: 0,
    sort: 'id',
  })

  const counts: MediaPlaceholderBackfillCounts = {
    scanned: 0,
    placeholdersGenerated: 0,
    postersGenerated: 0,
    skipped: 0,
    failed: 0,
    remaining: 0,
  }

  for (const doc of result.docs as Media[]) {
    if (!mediaNeedsPlaceholderWork(doc)) {
      counts.skipped += 1
      continue
    }
    if (counts.scanned >= limit) {
      counts.remaining += 1
      continue
    }

    counts.scanned += 1
    try {
      const ensured = await ensureMediaPlaceholder(payload, doc)
      if (ensured.placeholderGenerated) counts.placeholdersGenerated += 1
      if (ensured.posterGenerated) counts.postersGenerated += 1
      if (ensured.skipped) counts.skipped += 1
      if (!ensured.placeholderGenerated && !ensured.posterGenerated && !ensured.skipped) {
        counts.failed += 1
        payload.logger.warn(`Could not build a placeholder for media ${doc.id}`)
      } else if (mediaNeedsPlaceholderWork(ensured.media)) {
        counts.remaining += 1
      }
    } catch (error) {
      counts.failed += 1
      payload.logger.warn({
        err: error,
        msg: `Placeholder backfill failed for media ${doc.id}`,
      })
    }
  }

  return counts
}
