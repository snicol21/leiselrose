import { NextResponse } from 'next/server'
import { requestLoginCode } from '@/lib/otp'
import { getPayloadClient } from '@/lib/payload'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const phone = String(body.phone || '')
  const payload = await getPayloadClient()
  const result = await requestLoginCode(payload, phone)
  return NextResponse.json({
    ok: true,
    message: result.message,
  })
}
