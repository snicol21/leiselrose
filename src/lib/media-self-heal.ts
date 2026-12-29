import type { Payload } from 'payload'
import { backfillMediaPlaceholders, type MediaPlaceholderBackfillCounts } from './media-placeholder-backfill'
import { backfillMediaRenditions, type MediaRenditionBackfillCounts } from './media-rendition-backfill'

export type MediaSelfHealCounts = {
  placeholders: MediaPlaceholderBackfillCounts
  renditions: MediaRenditionBackfillCounts
  fixed: number
  remaining: number
}

export async function selfHealMediaDerivatives(
  payload: Payload,
  options?: { placeholderLimit?: number; renditionLimit?: number },
): Promise<MediaSelfHealCounts> {
  const placeholders = await backfillMediaPlaceholders(payload, {
    limit: options?.placeholderLimit ?? 8,
  })
  const renditions = await backfillMediaRenditions(payload, {
    limit: options?.renditionLimit ?? 1,
  })
  const fixed =
    placeholders.placeholdersGenerated +
    placeholders.postersGenerated +
    renditions.generated +
    renditions.keptOriginal
  const remaining = placeholders.remaining + renditions.remaining
  payload.logger.info(
    `Media self-heal fixed ${fixed} items, placeholders generated ${placeholders.placeholdersGenerated}, posters generated ${placeholders.postersGenerated}, renditions generated ${renditions.generated}, originals kept ${renditions.keptOriginal}, remaining ${remaining}`,
  )
  return { placeholders, renditions, fixed, remaining }
}
