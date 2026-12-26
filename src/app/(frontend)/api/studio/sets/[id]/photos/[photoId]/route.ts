import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { detailStripGeneratingData, shouldAutoGenerateStrip } from '@/lib/nail-strip-generate'
import { scheduleDetailStripGeneration } from '@/lib/nail-strip-schedule'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { photoIdsOf, relationId, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export const maxDuration = 60

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; photoId: string }> },
) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id, photoId } = await params
  const payload = await getPayloadClient()

  let set: NailSet
  try {
    set = (await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })) as NailSet
  } catch {
    return jsonError('Set not found.', 404)
  }

  const current = photoIdsOf(set)
  const removeId = Number(photoId)
  if (!current.includes(removeId)) return jsonError('That photo is not on this set.', 404)

  const updated = (await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
    data: { photos: current.filter((item) => item !== removeId) },
  })) as NailSet
  let record = updated
  if (shouldAutoGenerateStrip(updated, true)) {
    record = (await payload.update({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
      data: detailStripGeneratingData(),
    })) as NailSet
    scheduleDetailStripGeneration(id, {}, relationId(set.client))
  }
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(record) })
}
