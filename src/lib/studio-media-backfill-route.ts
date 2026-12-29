import type { Payload } from 'payload'
import { requireStaffPayload, studioPrivateJson } from './http'

export async function staffMediaBackfillGet(countRemaining: (payload: Payload) => Promise<number>) {
  const staff = await requireStaffPayload()
  if (staff.error) return staff.error
  const remaining = await countRemaining(staff.payload)
  return studioPrivateJson({ remaining })
}

export async function staffMediaBackfillPost(
  request: Request,
  runBackfill: (payload: Payload, options: { limit: number }) => Promise<unknown>,
  defaultLimit: number,
  afterRun?: () => void,
) {
  const staff = await requireStaffPayload()
  if (staff.error) return staff.error

  const body = (await request.json().catch(() => null)) as { limit?: number } | null
  const requested = Number(body?.limit)
  const limit = Number.isFinite(requested) ? requested : defaultLimit
  const counts = await runBackfill(staff.payload, { limit })
  afterRun?.()
  return studioPrivateJson(counts)
}
