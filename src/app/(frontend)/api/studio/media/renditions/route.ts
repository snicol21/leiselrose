import { backfillMediaRenditions, countMediaMissingRenditions } from '@/lib/media-rendition-backfill'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { staffMediaBackfillGet, staffMediaBackfillPost } from '@/lib/studio-media-backfill-route'

export const maxDuration = 60

export async function GET() {
  return staffMediaBackfillGet(countMediaMissingRenditions)
}

export async function POST(request: Request) {
  return staffMediaBackfillPost(request, backfillMediaRenditions, 1, revalidateStudioPaths)
}
