import { NextResponse } from 'next/server'
import { hashInviteToken, isInviteExpired } from '@/lib/invites'
import { getFullName } from '@/lib/names'
import { recordSuccessfulLogin } from '@/lib/login-activity'
import { getPayloadClient } from '@/lib/payload'
import { formatPhoneDisplay } from '@/lib/phone'

async function findInvite(token: string) {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { inviteTokenHash: { equals: hashInviteToken(token) } },
  })
  return { payload, user: result.docs[0] || null }
}

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const { user } = await findInvite(token)
  if (!user || user.inviteAcceptedAt || isInviteExpired(user.inviteExpiresAt)) {
    return NextResponse.json({ error: 'Invite is invalid or expired.' }, { status: 400 })
  }
  return NextResponse.json({
    ok: true,
    displayName: getFullName(user) || user.displayName,
    phone: formatPhoneDisplay(user.phone),
  })
}

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const body = await request.json().catch(() => ({}))
  const password = String(body.password || '')
  if (password.length < 8) {
    return NextResponse.json({ error: 'Use at least 8 characters.' }, { status: 400 })
  }

  const { payload, user } = await findInvite(token)
  if (!user || user.role !== 'client' || user.inviteAcceptedAt || isInviteExpired(user.inviteExpiresAt)) {
    return NextResponse.json({ error: 'Invite is invalid or expired.' }, { status: 400 })
  }

  await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      password,
      inviteAcceptedAt: new Date().toISOString(),
      inviteTokenHash: null,
      inviteExpiresAt: null,
    },
  })

  const login = await payload.login({
    collection: 'users',
    data: { email: user.email, password },
  })
  if (login.user) {
    await recordSuccessfulLogin(payload, login.user as typeof user)
  }

  const response = NextResponse.json({ ok: true })
  if (login.token) {
    response.cookies.set('payload-token', login.token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    })
  }
  return response
}
