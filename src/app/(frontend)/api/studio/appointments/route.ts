import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'

export async function GET() {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'appointments',
    overrideAccess: true,
    depth: 1,
    limit: 200,
    sort: 'scheduledFor',
  })
  return NextResponse.json({ appointments: result.docs })
}

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const body = await request.json().catch(() => ({}))
  if (!body.clientId || !body.scheduledFor) return jsonError('Client and date/time are required.')
  const payload = await getPayloadClient()
  const created = await payload.create({
    collection: 'appointments',
    overrideAccess: true,
    data: {
      client: Number(body.clientId),
      scheduledFor: new Date(body.scheduledFor).toISOString(),
      plannedStyle: body.plannedStyle || '',
      estimatedMinutes: body.estimatedMinutes || undefined,
      notes: body.notes || '',
      status: 'scheduled',
    },
  })
  return NextResponse.json({ id: created.id })
}
