import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { generateAndStoreDetailStrip } from '@/lib/nail-strip-generate'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { relationId, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export const maxDuration = 180

async function loadSet(id: string) {
  const payload = await getPayloadClient()
  try {
    const set = await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })
    return { payload, set: set as NailSet }
  } catch {
    return { payload, set: null }
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const { payload, set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)

  const body = (await request.json().catch(() => ({}))) as {
    photoId?: string | number
    force?: boolean
  }
  const photoIdRaw = body.photoId
  const photoId =
    photoIdRaw == null || photoIdRaw === ''
      ? null
      : Number(photoIdRaw)
  if (photoId != null && (!Number.isFinite(photoId) || photoId <= 0)) {
    return jsonError('Choose a valid photo.')
  }

  const result = await generateAndStoreDetailStrip(payload, id, {
    photoId,
    force: Boolean(body.force),
  })

  const updated = await loadSet(id)
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })

  if (result.skipped) {
    return NextResponse.json({
      set: updated.set ? toStudioSetRecord(updated.set) : null,
      skipped: true,
      message: result.message,
    })
  }

  if (result.status === 'failed') {
    return NextResponse.json(
      {
        error: result.message || 'Could not detect clear nails.',
        set: updated.set ? toStudioSetRecord(updated.set) : null,
      },
      { status: 422 },
    )
  }

  return NextResponse.json({
    set: updated.set ? toStudioSetRecord(updated.set) : null,
    slices: result.slices || null,
  })
}
