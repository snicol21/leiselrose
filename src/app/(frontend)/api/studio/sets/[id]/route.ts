import { NextResponse } from 'next/server'
import { clearAppointmentLinksForSet, unlinkSetAppointmentIfClientChanged } from '@/lib/appointment-sets'
import { jsonError } from '@/lib/http'
import { revalidateStudioPaths } from '@/lib/revalidate'
import {
  isTagsOnlyPatch,
  parseSetUpdate,
  parseTagsOnlyPatch,
  relationId,
  toStudioSetRecord,
} from '@/lib/studio-sets'
import { requireStaffNailSet } from '@/lib/studio-route'
import { requireLinkableStudioClient } from '@/lib/studio-clients'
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

  if (parsed.data.clientId) {
    const linked = await requireLinkableStudioClient(payload, parsed.data.clientId, {
      alreadyLinkedId: previousClientId,
    })
    if ('error' in linked) return jsonError(linked.error)
  }

  await unlinkSetAppointmentIfClientChanged(payload, Number(id), parsed.data.clientId)

  await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
    data: {
      title: parsed.data.title,
      notes: parsed.data.notes,
      completedAt: parsed.data.completedAt,
      shape: parsed.data.shape,
      length: parsed.data.length,
      technique: parsed.data.technique,
      tags: parsed.data.tags,
      ...(Object.prototype.hasOwnProperty.call(body, 'colorTags') ? { colorTags: parsed.data.colorTags } : {}),
      ...(Object.prototype.hasOwnProperty.call(body, 'vibeTags') ? { vibeTags: parsed.data.vibeTags } : {}),
      featuredInLookbook: parsed.data.featuredInLookbook,
      leiselsPick: parsed.data.leiselsPick,
      client: parsed.data.clientId,
      priceCents: parsed.data.priceCents,
      tipCents: parsed.data.tipCents,
    },
  })

  const refreshed = (await payload.findByID({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
  })) as NailSet

  revalidateStudioPaths({
    setId: id,
    clientId: parsed.data.clientId,
    previousClientId,
  })

  return NextResponse.json({ set: toStudioSetRecord(refreshed) })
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
