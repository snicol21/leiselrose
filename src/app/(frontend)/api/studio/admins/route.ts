import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { changeStudioRole, createStudioAdmin } from '@/lib/admins'
import { getPayloadClient } from '@/lib/payload'
import { visibleEmail } from '@/lib/phone'

export async function GET() {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 200,
    sort: 'displayName',
    where: { role: { in: ['admin', 'co_admin', 'client'] } },
  })
  return NextResponse.json({
    users: result.docs.map((user) => ({
      id: user.id,
      displayName: user.displayName,
      phone: user.phone,
      email: visibleEmail(user.email),
      role: user.role,
    })),
  })
}

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error || !auth.user) return auth.error
  const body = await request.json().catch(() => ({}))
  const payload = await getPayloadClient()
  try {
    const created = await createStudioAdmin(payload, {
      displayName: String(body.displayName || ''),
      phone: String(body.phone || ''),
      email: body.email ? String(body.email) : null,
      password: body.password ? String(body.password) : null,
    })
    return NextResponse.json({ id: created.id })
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Could not add admin.')
  }
}

export async function PATCH(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error || !auth.user) return auth.error
  const body = await request.json().catch(() => ({}))
  const targetId = Number(body.userId)
  const nextRole = body.role === 'admin' || body.role === 'client' ? body.role : null
  if (!targetId || !nextRole) return jsonError('User and role are required.')

  const payload = await getPayloadClient()
  try {
    const updated = await changeStudioRole(payload, auth.user, targetId, nextRole)
    return NextResponse.json({ id: updated.id, role: updated.role })
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Could not update role.')
  }
}
