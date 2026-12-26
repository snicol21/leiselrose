import { NextResponse } from 'next/server'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getFullName } from '@/lib/names'
import { changeStudioRole, createStudioAdmin, updateStudioAdminAlsoClient } from '@/lib/admins'
import { getPayloadClient } from '@/lib/payload'
import { visibleEmail } from '@/lib/phone'
import { isAlsoClient, parseAdminAlsoClientUpdate } from '@/lib/studio-clients'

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
      displayName: getFullName(user) || user.displayName,
      phone: user.phone,
      email: visibleEmail(user.email),
      role: user.role,
      alsoClient: isAlsoClient(user.alsoClient),
    })),
  })
}

export async function POST(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error || !auth.user) return auth.error
  const body = await request.json().catch(() => ({}))
  if (body.alsoClient !== undefined && typeof body.alsoClient !== 'boolean') {
    return jsonError('Include as client must be true or false.')
  }
  const payload = await getPayloadClient()
  try {
    const created = await createStudioAdmin(payload, {
      displayName: String(body.displayName || ''),
      phone: String(body.phone || ''),
      email: body.email ? String(body.email) : null,
      password: body.password ? String(body.password) : null,
      alsoClient: body.alsoClient === true,
    })
    return NextResponse.json({ id: created.id, alsoClient: isAlsoClient(created.alsoClient) })
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Could not add admin.')
  }
}

export async function PATCH(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error || !auth.user) return auth.error
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const targetId = Number(body.userId)
  const nextRole = body.role === 'admin' || body.role === 'client' ? body.role : null
  const wantsAlsoClient = Object.prototype.hasOwnProperty.call(body, 'alsoClient')
  if (!targetId) return jsonError('User is required.')
  if (!nextRole && !wantsAlsoClient) return jsonError('User and role are required.')

  const payload = await getPayloadClient()
  try {
    let updatedRole: string | undefined
    let updatedAlsoClient: boolean | undefined

    if (nextRole) {
      const updated = await changeStudioRole(payload, auth.user, targetId, nextRole)
      updatedRole = updated.role
      updatedAlsoClient = isAlsoClient(updated.alsoClient)
    }

    if (wantsAlsoClient) {
      const parsed = parseAdminAlsoClientUpdate({ ...body, userId: targetId })
      if (parsed.error || parsed.alsoClient === undefined) {
        return jsonError(parsed.error || 'Include as client must be true or false.')
      }
      const updated = await updateStudioAdminAlsoClient(payload, targetId, parsed.alsoClient)
      updatedRole = updated.role
      updatedAlsoClient = isAlsoClient(updated.alsoClient)
    }

    return NextResponse.json({
      id: targetId,
      role: updatedRole,
      alsoClient: updatedAlsoClient,
    })
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : 'Could not update admin.')
  }
}
