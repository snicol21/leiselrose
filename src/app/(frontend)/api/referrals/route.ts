import { NextResponse } from 'next/server'
import { jsonError } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { clientIpFromHeaders } from '@/lib/client-ip'
import { submitReferral } from '@/lib/referrals'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const payload = await getPayloadClient()
  const result = await submitReferral({
    payload,
    input: body,
    ip: clientIpFromHeaders(request.headers),
  })
  if (!result.ok) return jsonError(result.error, result.status)
  return NextResponse.json({ ok: true, message: result.message })
}
