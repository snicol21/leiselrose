import { NextResponse } from 'next/server'
import { isNailSetTag, type NailSetTag } from '@/lib/constants'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const body = await request.json().catch(() => ({}))
  const payload = await getPayloadClient()

  try {
    await payload.findByID({ collection: 'nail-sets', id, overrideAccess: true })
  } catch {
    return jsonError('Set not found.', 404)
  }

  const tags = Array.isArray(body.tags)
    ? body.tags.map((tag: unknown) => String(tag)).filter(isNailSetTag)
    : null
  if (!tags) return jsonError('Choose one or more studio tags.')

  const updated = await payload.update({
    collection: 'nail-sets',
    id,
    overrideAccess: true,
    data: { tags: tags as NailSetTag[] },
  })

  return NextResponse.json({ id: updated.id, tags: updated.tags || [] })
}
