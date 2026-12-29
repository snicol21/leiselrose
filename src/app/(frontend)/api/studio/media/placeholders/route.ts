import { backfillMediaPlaceholders, countMediaMissingPlaceholders } from '@/lib/media-placeholder-backfill'
import { staffMediaBackfillGet, staffMediaBackfillPost } from '@/lib/studio-media-backfill-route'

export const maxDuration = 60

export async function GET() {
  return staffMediaBackfillGet(countMediaMissingPlaceholders)
}

export async function POST(request: Request) {
  return staffMediaBackfillPost(request, backfillMediaPlaceholders, 8)
}
