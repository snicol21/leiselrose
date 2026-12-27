import { NextResponse } from 'next/server'
import { getPayloadClient } from '@/lib/payload'
import { revokeRequestSession } from '@/lib/session'

export async function POST(request: Request) {
  try {
    const payload = await getPayloadClient()
    await revokeRequestSession(payload, request.headers)
  } catch {
    // Always clear the browser cookie even if the session row is already gone.
  }

  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: '/' },
  })
  response.cookies.set('payload-token', '', { path: '/', maxAge: 0 })
  return response
}
