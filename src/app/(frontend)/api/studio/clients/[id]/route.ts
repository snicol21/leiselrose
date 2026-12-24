import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { visibleEmail } from '@/lib/phone'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const { id } = await params
  const payload = await getPayloadClient()
  try {
    const client = await payload.findByID({
      collection: 'users',
      id,
      overrideAccess: true,
    })
    if (client.role !== 'client') return jsonError('Client not found.', 404)
    const sets = await payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 0,
      sort: '-completedAt',
      where: { client: { equals: client.id } },
    })
    return NextResponse.json({
      client: {
        id: client.id,
        displayName: client.displayName,
        email: visibleEmail(client.email),
        phone: client.phone,
        smsOptIn: client.smsOptIn,
      },
      sets: sets.docs.map((set) => ({
        id: set.id,
        title: set.title,
        completedAt: set.completedAt,
        technique: set.technique,
      })),
    })
  } catch {
    return jsonError('Client not found.', 404)
  }
}
