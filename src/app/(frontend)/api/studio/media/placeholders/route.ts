import { requireStaffPayload, studioPrivateJson } from '@/lib/http'
import { backfillMediaPlaceholders, countMediaMissingPlaceholders } from '@/lib/media-placeholder-backfill'

export const maxDuration = 60

export async function GET() {
  const staff = await requireStaffPayload()
  if (staff.error) return staff.error
  const remaining = await countMediaMissingPlaceholders(staff.payload)
  return studioPrivateJson({ remaining })
}

export async function POST(request: Request) {
  const staff = await requireStaffPayload()
  if (staff.error) return staff.error

  const body = (await request.json().catch(() => null)) as { limit?: number } | null
  const requested = Number(body?.limit)
  const limit = Number.isFinite(requested) ? requested : 8
  const counts = await backfillMediaPlaceholders(staff.payload, { limit })
  return studioPrivateJson(counts)
}
