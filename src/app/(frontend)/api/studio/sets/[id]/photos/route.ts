import { NextResponse } from 'next/server'
import { jsonError } from '@/lib/http'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { mimeTypeFromUpload, validateStudioMediaFiles } from '@/lib/media'
import { requireStaffNailSet } from '@/lib/studio-route'
import { photoIdsOf, relationId, reorderPhotoIds, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export const maxDuration = 60

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return loaded.error
  const { payload, set } = loaded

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
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(updated as NailSet) })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return loaded.error
  const { payload, set } = loaded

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
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(updated as NailSet) })
}
