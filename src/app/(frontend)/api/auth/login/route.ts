import { NextResponse } from 'next/server'
import { findUserForLogin } from '@/lib/login'
import { getPayloadClient } from '@/lib/payload'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const identifier = String(body.identifier || body.phone || body.email || '').trim()
  const password = String(body.password || '')
  if (!identifier || !password) {
    return NextResponse.json({ error: 'Phone number and password are required.' }, { status: 400 })
  }

  const payload = await getPayloadClient()
  const user = await findUserForLogin(payload, identifier)
  if (!user) {
    return NextResponse.json({ error: 'Could not sign in.' }, { status: 401 })
  }

  try {
    const login = await payload.login({
      collection: 'users',
      data: { email: user.email, password },
    })
    const response = NextResponse.json({
      user: {
        id: login.user?.id,
        role: login.user && 'role' in login.user ? login.user.role : user.role,
        displayName: login.user && 'displayName' in login.user ? login.user.displayName : user.displayName,
      },
    })
    if (login.token) {
      response.cookies.set('payload-token', login.token, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      })
    }
    return response
  } catch {
    return NextResponse.json({ error: 'Could not sign in.' }, { status: 401 })
  }
}
