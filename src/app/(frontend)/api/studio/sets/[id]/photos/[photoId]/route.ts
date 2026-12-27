import { NextResponse } from 'next/server'
import { jsonError } from '@/lib/http'
import { parsePhotoFraming } from '@/lib/photo-framing'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { requireStaffNailSet, studioSetResponse } from '@/lib/studio-route'
import { photoIdsOf, relationId } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export const maxDuration = 60

async function loadSetPhoto(params: Promise<{ id: string; photoId: string }>) {
  const { id, photoId } = await params
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return { error: loaded.error }

  const current = photoIdsOf(loaded.set)
  const mediaId = Number(photoId)
  if (!current.includes(mediaId)) return { error: jsonError('That photo is not on this set.', 404) }
  return { id, payload: loaded.payload, set: loaded.set, current, mediaId }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; photoId: string }> },
) {
  const loaded = await loadSetPhoto(params)
  if ('error' in loaded) return loaded.error

  const updated = (await loaded.payload.update({
    collection: 'nail-sets',
    id: loaded.id,
    overrideAccess: true,
    depth: 1,
    data: { photos: loaded.current.filter((item) => item !== loaded.mediaId) },
  })) as NailSet
  revalidateStudioPaths({ setId: loaded.id, clientId: relationId(loaded.set.client) })
  return NextResponse.json(studioSetResponse(updated))
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; photoId: string }> },
) {
  const loaded = await loadSetPhoto(params)
  if ('error' in loaded) return loaded.error

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const parsed = parsePhotoFraming(body)
  if (!parsed.data) return jsonError(parsed.error || 'Choose a valid photo framing.')

  await loaded.payload.update({
    collection: 'media',
    id: loaded.mediaId,
    overrideAccess: true,
    data: {
      focalX: parsed.data.focalX,
      focalY: parsed.data.focalY,
      focalZoom: parsed.data.focalZoom,
    },
  })

  const updated = (await loaded.payload.findByID({
    collection: 'nail-sets',
    id: loaded.id,
    overrideAccess: true,
    depth: 1,
  })) as NailSet
  revalidateStudioPaths({ setId: loaded.id, clientId: relationId(loaded.set.client) })
  return NextResponse.json(studioSetResponse(updated))
}
