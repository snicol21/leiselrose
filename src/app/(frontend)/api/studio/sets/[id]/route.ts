import { NextResponse } from 'next/server'
import { clearAppointmentLinksForSet, unlinkSetAppointmentIfClientChanged } from '@/lib/appointment-sets'
import { withLockedRows } from '@/lib/db-lock'
import { jsonError } from '@/lib/http'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { lookbookPhotoRequiredError } from '@/lib/studio-lookbook'
import {
  isLookbookOnlyPatch,
  isTagsOnlyPatch,
  parseLookbookOnlyPatch,
  parseSetUpdate,
  parseTagsOnlyPatch,
  photoIdsOf,
  relationId,
  toStudioSetRecord,
} from '@/lib/studio-sets'
import { requireStaffNailSet } from '@/lib/studio-route'
import { requireLinkableStudioClient } from '@/lib/studio-clients'
import { STALE_SET_UPDATE_ERROR, updatedAtMatches } from '@/lib/stale-update'
import type { NailSet } from '@/payload-types'

export const maxDuration = 60

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return loaded.error
  return NextResponse.json({ set: toStudioSetRecord(loaded.set) })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return loaded.error
  const { payload, set } = loaded

  const previousClientId = relationId(set.client)

  const lookbookOnly = isLookbookOnlyPatch(body)

  if (!isTagsOnlyPatch(body) && !lookbookOnly && !updatedAtMatches(set.updatedAt, body.updatedAt)) {
    return jsonError(STALE_SET_UPDATE_ERROR, 409)
  }

  if (lookbookOnly) {
    const parsed = parseLookbookOnlyPatch(body)
    if (!parsed.data) return jsonError(parsed.error || 'Could not update Lookbook.')
    const photoError = lookbookPhotoRequiredError(parsed.data.featuredInLookbook, photoIdsOf(set).length)
    if (photoError) return jsonError(photoError)
    const updated = await payload.update({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
      data: { featuredInLookbook: parsed.data.featuredInLookbook },
    })
    revalidateStudioPaths({ setId: id, clientId: previousClientId })
    return NextResponse.json({ set: toStudioSetRecord(updated as NailSet) })
  }

  if (isTagsOnlyPatch(body)) {
    const parsed = parseTagsOnlyPatch(body)
    if (!parsed.data) return jsonError(parsed.error || 'Could not update tags.')
    const updated = await payload.update({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
      data: parsed.data,
    })
    revalidateStudioPaths({ setId: id, clientId: previousClientId })
    return NextResponse.json({ id: updated.id, tags: updated.tags || [], set: toStudioSetRecord(updated as NailSet) })
  }

  const parsed = parseSetUpdate(body)
  if (!parsed.data) return jsonError(parsed.error || 'Could not update this set.')
  const update = parsed.data

  if (update.clientId) {
    const linked = await requireLinkableStudioClient(payload, update.clientId, {
      alreadyLinkedId: previousClientId,
    })
    if ('error' in linked) return jsonError(linked.error)
  }

  try {
    const refreshed = await withLockedRows(payload, [{ table: 'nail_sets', id: Number(id) }], async (req) => {
      const fresh = (await payload.findByID({
        collection: 'nail-sets',
        id,
        overrideAccess: true,
        depth: 0,
        req,
      })) as NailSet
      if (!updatedAtMatches(fresh.updatedAt, body.updatedAt)) {
        return null
      }

      await unlinkSetAppointmentIfClientChanged(payload, Number(id), update.clientId, req)

      await payload.update({
        collection: 'nail-sets',
        id,
        overrideAccess: true,
        depth: 1,
        req,
        data: {
          title: update.title,
          notes: update.notes,
          completedAt: update.completedAt,
          shape: update.shape,
          length: update.length,
          technique: update.technique,
          tags: update.tags,
          ...(Object.prototype.hasOwnProperty.call(body, 'colorTags') ? { colorTags: update.colorTags } : {}),
          ...(Object.prototype.hasOwnProperty.call(body, 'vibeTags') ? { vibeTags: update.vibeTags } : {}),
          featuredInLookbook: update.featuredInLookbook,
          leiselsPick: update.leiselsPick,
          client: update.clientId,
          priceCents: update.priceCents,
          tipCents: update.tipCents,
        },
      })

      return (await payload.findByID({
        collection: 'nail-sets',
        id,
        overrideAccess: true,
        depth: 1,
        req,
      })) as NailSet
    })

    if (!refreshed) return jsonError(STALE_SET_UPDATE_ERROR, 409)

    revalidateStudioPaths({
      setId: id,
      clientId: update.clientId,
      previousClientId,
    })

    return NextResponse.json({ set: toStudioSetRecord(refreshed) })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update this set.'
    return jsonError(message)
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return loaded.error
  const { payload, set } = loaded

  const clientId = relationId(set.client)
  await clearAppointmentLinksForSet(payload, Number(id))
  await payload.delete({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
  })
  revalidateStudioPaths({ setId: id, clientId })
  return NextResponse.json({ ok: true, id: Number(id) })
}
