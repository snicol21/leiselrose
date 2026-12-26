import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { relationId, toStudioSetRecord } from '@/lib/studio-sets'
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

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const { payload, set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)

  const form = await request.formData()
  const file = form.get('detailStrip')
  if (!(file instanceof File) || file.size <= 0) return jsonError('Choose a close-up nail strip to save.')

  const buffer = Buffer.from(await file.arrayBuffer())
  const media = await payload.create({
    collection: 'media',
    overrideAccess: true,
    data: { alt: `${set.title} close-up nail strip by Leisel Rose` },
    file: {
      data: buffer,
      mimetype: file.type || 'image/png',
      name: file.name || 'nail-strip.png',
      size: file.size,
    },
  })

  const updated = await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
    data: {
      detailStripImage: media.id,
      detailStripManual: true,
      detailStripStatus: 'ready',
      detailStripSlices: null,
      detailStripTiles: null,
      detailStripStartedAt: null,
    },
  })
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(updated as NailSet) })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const { payload, set } = await loadSet(id)
  if (!set) return jsonError('Set not found.', 404)

  const updated = await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    depth: 1,
    data: {
      detailStripImage: null,
      detailStripManual: false,
      detailStripStatus: 'idle',
      detailStripSlices: null,
      detailStripTiles: null,
      detailStripStartedAt: null,
    },
  })
  revalidateStudioPaths({ setId: id, clientId: relationId(set.client) })
  return NextResponse.json({ set: toStudioSetRecord(updated as NailSet) })
}
