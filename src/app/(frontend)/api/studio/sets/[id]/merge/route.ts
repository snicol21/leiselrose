import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import {
  mergeableFromNailSet,
  mergeSets,
  parseSourceSetId,
} from '@/lib/merge-sets'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { clientNameOf, freeformTagsOf, relationId, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'
import type { Payload } from 'payload'

async function loadSet(payload: Payload, id: string | number) {
  try {
    const set = await payload.findByID({
      collection: 'nail-sets',
      id,
      overrideAccess: true,
      depth: 1,
    })
    return set as NailSet
  } catch {
    return null
  }
}

async function appointmentsForSet(payload: Payload, setId: number) {
  const linked = await payload.find({
    collection: 'appointments',
    overrideAccess: true,
    depth: 0,
    limit: 20,
    where: { nailSet: { equals: setId } },
  })
  return linked.docs
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const { id } = await params
  const targetId = Number(id)
  if (!Number.isFinite(targetId)) return jsonError('Set not found.', 404)

  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const parsed = parseSourceSetId(body.sourceSetId, targetId)
  if (!parsed.id) return jsonError(parsed.error || 'Choose another set to merge.')

  const payload = await getPayloadClient()
  const target = await loadSet(payload, targetId)
  if (!target) return jsonError('Set not found.', 404)
  const source = await loadSet(payload, parsed.id)
  if (!source) return jsonError('The other set was not found.', 404)

  const merged = mergeSets(
    mergeableFromNailSet(target, {
      clientName: clientNameOf(target),
      colorTags: freeformTagsOf(target.colorTags),
      vibeTags: freeformTagsOf(target.vibeTags),
    }),
    mergeableFromNailSet(source, {
      clientName: clientNameOf(source),
      colorTags: freeformTagsOf(source.colorTags),
      vibeTags: freeformTagsOf(source.vibeTags),
    }),
  )

  const previousClientId = relationId(target.client)
  const sourceClientId = relationId(source.client)
  const targetAppointmentId = relationId(target.appointment)
  const sourceAppointmentId = relationId(source.appointment)
  const sourceAppointments = await appointmentsForSet(payload, source.id)

  if (sourceAppointmentId != null) {
    await payload.update({
      collection: 'nail-sets',
      id: source.id,
      overrideAccess: true,
      data: { appointment: null },
    })
  }

  await payload.update({
    collection: 'nail-sets',
    id: target.id,
    overrideAccess: true,
    depth: 0,
    data: {
      title: merged.title,
      notes: merged.notes,
      paymentNotes: merged.paymentNotes,
      completedAt: merged.completedAt,
      shape: (merged.shape || null) as NailSet['shape'],
      length: (merged.length || null) as NailSet['length'],
      technique: (merged.technique || null) as NailSet['technique'],
      tags: merged.tags,
      colorTags: merged.colorTags,
      vibeTags: merged.vibeTags,
      featuredInLookbook: merged.featuredInLookbook,
      leiselsPick: merged.leiselsPick,
      client: merged.clientId,
      priceCents: merged.priceCents,
      durationMinutes: merged.durationMinutes,
      photos: merged.photoIds,
      detailStripImage: merged.detailStripId,
    },
  })

  const nextAppointmentId = targetAppointmentId ?? sourceAppointmentId
  if (targetAppointmentId == null && sourceAppointments.length) {
    for (const appointment of sourceAppointments) {
      await payload.update({
        collection: 'appointments',
        id: appointment.id,
        overrideAccess: true,
        data: { nailSet: target.id },
      })
    }
    if (nextAppointmentId != null) {
      await payload.update({
        collection: 'nail-sets',
        id: target.id,
        overrideAccess: true,
        data: { appointment: nextAppointmentId },
      })
    }
  } else {
    for (const appointment of sourceAppointments) {
      await payload.update({
        collection: 'appointments',
        id: appointment.id,
        overrideAccess: true,
        data: { nailSet: targetAppointmentId === appointment.id ? target.id : null },
      })
    }
  }

  await payload.delete({
    collection: 'nail-sets',
    id: source.id,
    overrideAccess: true,
  })

  const updated = await loadSet(payload, target.id)
  if (!updated) return jsonError('The merged set could not be loaded.', 500)

  revalidateStudioPaths({
    setId: target.id,
    clientId: merged.clientId,
    previousClientId,
  })
  revalidateStudioPaths({
    setId: source.id,
    clientId: sourceClientId,
    previousClientId: sourceClientId,
  })

  return NextResponse.json({
    ok: true,
    set: toStudioSetRecord(updated),
    mergedFromTitle: source.title,
  })
}
