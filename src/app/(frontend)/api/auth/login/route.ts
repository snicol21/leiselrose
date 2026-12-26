import { NextResponse } from 'next/server'
import { findUserForLogin } from '@/lib/login'
import { getPayloadClient } from '@/lib/payload'
import { sessionCookieOptions } from '@/lib/session'
import { isStaff } from '@/lib/access'
import { getFullName } from '@/lib/names'
import { recordSuccessfulLogin } from '@/lib/login-activity'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const email = String(body.email || body.identifier || '').trim().toLowerCase()
  const password = String(body.password || '')
  if (!email || !password) {
    return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 })
  }

  const payload = await getPayloadClient()
  const user = await findUserForLogin(payload, email)
  if (!user || !isStaff(user)) {
    return NextResponse.json({ error: 'Could not sign in.' }, { status: 401 })
  }

  try {
    const login = await payload.login({
      collection: 'users',
      data: { email: user.email, password },
    })
    if (login.user) {
      await recordSuccessfulLogin(payload, login.user as typeof user)
    }
    const response = NextResponse.json({
      user: {
        id: login.user?.id,
        role: user.role,
        displayName: getFullName(user) || user.displayName,
      },
    })
    if (login.token) {
      response.cookies.set('payload-token', login.token, sessionCookieOptions())
    }
    return response
  } catch {
    return NextResponse.json({ error: 'Could not sign in.' }, { status: 401 })
  }
}
