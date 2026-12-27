import { NextResponse } from 'next/server'
import { latestCapturedLoginCode, latestOutboundCapture, readOutboundCaptures } from '@/lib/outbound-capture'
import { canUseTestHelpers } from '@/lib/test-mode'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  if (!canUseTestHelpers()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const url = new URL(request.url)
  const to = url.searchParams.get('to') || ''
  const channel = url.searchParams.get('channel')
  const kind = url.searchParams.get('kind') || undefined
  const latest = latestOutboundCapture({
    channel: channel === 'sms' || channel === 'email' ? channel : undefined,
    to: to || undefined,
    kind,
  })

  return NextResponse.json({
    latest,
    code: to ? latestCapturedLoginCode(to) : latest?.code || null,
    messages: readOutboundCaptures().slice(-50),
  })
}
