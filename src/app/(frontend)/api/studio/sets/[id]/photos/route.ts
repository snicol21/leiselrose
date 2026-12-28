import { NextResponse } from 'next/server'
import { jsonError } from '@/lib/http'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { validateStudioMediaFiles } from '@/lib/media'
import {
  createStudioMediaFromDirectUpload,
  createStudioMediaFromUpload,
  posterFilesFromForm,
} from '@/lib/studio-media-upload'
import { mediaFromStudioJson, requestWantsJson } from '@/lib/studio-set-request'
import { requireStaffNailSet } from '@/lib/studio-route'
import { photoIdsOf, relationId, reorderPhotoIds, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export const maxDuration = 60

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return loaded.error
  const { payload, set } = loaded

  const photoIds = photoIdsOf(set)
  const alt = `${set.title} nail set by Leisel Rose`

  try {
    if (requestWantsJson(request)) {
      const body = await request.json().catch(() => ({}))
      const mediaRefs = mediaFromStudioJson(body)
      if (!mediaRefs) return jsonError('Could not read the uploaded photos.')
      if (!mediaRefs.length) return jsonError('Choose at least one photo or short video to upload.')
      for (const media of mediaRefs) {
        const created = await createStudioMediaFromDirectUpload(payload, media, alt)
        photoIds.push(created.id)
      }
    } else {
      const form = await request.formData()
      const files = form.getAll('photos').filter((item): item is File => item instanceof File && item.size > 0)
      if (!files.length) return jsonError('Choose at least one photo or short video to upload.')
      const mediaError = validateStudioMediaFiles(files)
      if (mediaError) return jsonError(mediaError)
      const posters = posterFilesFromForm(form, files.length)
      for (const [index, file] of files.entries()) {
        const media = await createStudioMediaFromUpload(payload, file, posters[index] || null, alt)
        photoIds.push(media.id)
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not upload photos.'
    return jsonError(message)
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
