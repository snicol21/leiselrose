import { NextResponse } from 'next/server'
import { verifyLoginCode } from '@/lib/otp'
import { getPayloadClient } from '@/lib/payload'
import { issueUserSession, sessionCookieOptions } from '@/lib/session'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const payload = await getPayloadClient()
  const result = await verifyLoginCode(payload, String(body.phone || ''), String(body.code || ''))
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 401 })
  }

  const session = await issueUserSession(payload, result.user)
  const response = NextResponse.json({
    user: {
      id: result.user.id,
      role: result.user.role,
      displayName: result.user.displayName,
    },
  })
  response.cookies.set('payload-token', session.token, sessionCookieOptions())
  return response
}
