import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { parsePhotoFraming } from '@/lib/photo-framing'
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
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(updated) })
}

export async function PATCH(
  request: Request,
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
  const mediaId = Number(photoId)
  if (!current.includes(mediaId)) return jsonError('That photo is not on this set.', 404)

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const parsed = parsePhotoFraming(body)
  if (!parsed.data) return jsonError(parsed.error || 'Choose a valid photo framing.')

  await payload.update({
    collection: 'media',
    id: mediaId,
    overrideAccess: true,
    data: {
      focalX: parsed.data.focalX,
      focalY: parsed.data.focalY,
      focalZoom: parsed.data.focalZoom,
    },
  })

  const updated = (await payload.findByID({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
  })) as NailSet
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(updated) })
}
