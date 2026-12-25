import { NextResponse } from 'next/server'
import { clearAppointmentLinksForSet, unlinkSetAppointmentIfClientChanged } from '@/lib/appointment-sets'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import {
  isTagsOnlyPatch,
  parseSetUpdate,
  parseTagsInput,
  relationId,
  toStudioSetRecord,
} from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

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
    const tags = parseTagsInput(body.tags)
    if (!tags) return jsonError('Choose one or more studio tags.')
    const updated = await payload.update({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
      data: { tags },
    })
    revalidateStudioPaths({ setId: id, clientId: previousClientId })
    return NextResponse.json({ id: updated.id, tags: updated.tags || [], set: toStudioSetRecord(updated as NailSet) })
  }

  const parsed = parseSetUpdate(body)
  if (!parsed.data) return jsonError(parsed.error || 'Could not update this set.')

  if (parsed.data.clientId) {
    try {
      const client = await payload.findByID({
        collection: 'users',
        id: parsed.data.clientId,
        overrideAccess: true,
      })
      if (client.role !== 'client') return jsonError('Choose a valid client, or leave the client unassigned.')
    } catch {
      return jsonError('Choose a valid client, or leave the client unassigned.')
    }
  }

  await unlinkSetAppointmentIfClientChanged(payload, Number(id), parsed.data.clientId)

  const updated = await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
    data: {
      title: parsed.data.title,
      notes: parsed.data.notes,
      paymentNotes: parsed.data.paymentNotes,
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
      durationMinutes: parsed.data.durationMinutes,
    },
  })

  revalidateStudioPaths({
    setId: id,
    clientId: parsed.data.clientId,
    previousClientId,
  })

  return NextResponse.json({ set: toStudioSetRecord(updated as NailSet) })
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
