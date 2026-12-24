import { NextResponse } from 'next/server'
import { requestEmailLoginCode, requestLoginCode } from '@/lib/otp'
import { getPayloadClient } from '@/lib/payload'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const payload = await getPayloadClient()
  const email = String(body.email || '').trim()
  if (email) {
    const result = await requestEmailLoginCode(payload, email)
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.error, message: result.message }, { status: 503 })
    }
    return NextResponse.json({
      ok: true,
      message: result.message,
    })
  }

  const phone = String(body.phone || '')
  const result = await requestLoginCode(payload, phone)
  return NextResponse.json({
    ok: true,
    message: result.message,
  })
}
