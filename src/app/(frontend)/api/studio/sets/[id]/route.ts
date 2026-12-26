import { NextResponse } from 'next/server'
import { clearAppointmentLinksForSet, unlinkSetAppointmentIfClientChanged } from '@/lib/appointment-sets'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { detailStripGeneratingData, shouldAutoGenerateStrip } from '@/lib/nail-strip-generate'
import { scheduleDetailStripGeneration } from '@/lib/nail-strip-schedule'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import {
  isTagsOnlyPatch,
  parseSetUpdate,
  parseTagsOnlyPatch,
  relationId,
  toStudioSetRecord,
} from '@/lib/studio-sets'
import { requireLinkableStudioClient } from '@/lib/studio-clients'
import type { NailSet } from '@/payload-types'

export const maxDuration = 60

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

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const { set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)
  return NextResponse.json({ set: toStudioSetRecord(set) })
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const { payload, set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)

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

  let refreshed = (await payload.findByID({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
  })) as NailSet
  if (shouldAutoGenerateStrip(refreshed, false) && !refreshed.detailStripImage) {
    refreshed = (await payload.update({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
      data: detailStripGeneratingData(),
    })) as NailSet
    scheduleDetailStripGeneration(id, {}, parsed.data.clientId)
  }

  revalidateStudioPaths({
    setId: id,
    clientId: parsed.data.clientId,
    previousClientId,
  })

  return NextResponse.json({ set: toStudioSetRecord(refreshed) })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const { payload, set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)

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
