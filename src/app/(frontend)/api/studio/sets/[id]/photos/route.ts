import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { detailStripGeneratingData, shouldAutoGenerateStrip } from '@/lib/nail-strip-generate'
import { scheduleDetailStripGeneration } from '@/lib/nail-strip-schedule'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { mimeTypeFromUpload, validateStudioMediaFiles } from '@/lib/media'
import { photoIdsOf, relationId, reorderPhotoIds, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export const maxDuration = 60

async function queueStripIfNeeded(payload: Awaited<ReturnType<typeof getPayloadClient>>, set: NailSet) {
  if (!shouldAutoGenerateStrip(set, true)) return set
  const updated = (await payload.update({
    collection: 'nail-sets',
    id: set.id,
    overrideAccess: true,
    depth: 1,
    data: detailStripGeneratingData(),
  })) as NailSet
  scheduleDetailStripGeneration(set.id, {}, relationId(set.client))
  return updated
}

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

  const form = await request.formData()
  const files = form.getAll('photos').filter((item): item is File => item instanceof File && item.size > 0)
  if (!files.length) return jsonError('Choose at least one photo or short video to upload.')
  const mediaError = validateStudioMediaFiles(files)
  if (mediaError) return jsonError(mediaError)

  const photoIds = photoIdsOf(set)
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer())
    const media = await payload.create({
      collection: 'media',
      overrideAccess: true,
      data: { alt: `${set.title} nail set by Leisel Rose` },
      file: {
        data: buffer,
        mimetype: mimeTypeFromUpload(file),
        name: file.name || 'set.jpg',
        size: file.size,
      },
    })
    photoIds.push(media.id)
  }

  const updated = await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
    data: { photos: photoIds },
  })
  const withStatus = await queueStripIfNeeded(payload, updated as NailSet)
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(withStatus) })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const { payload, set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const nextIds = reorderPhotoIds(photoIdsOf(set), body.photoIds)
  if (!nextIds) return jsonError('Send the full photo order for this set.')

  const updated = await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
    data: { photos: nextIds },
  })
  const withStatus = await queueStripIfNeeded(payload, updated as NailSet)
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(withStatus) })
}
