import { NextResponse } from 'next/server'
import { getPublicReceipt } from '@/lib/queries'
import { assertNoPii } from '@/lib/privacy'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareToken: string }> },
) {
  const { shareToken } = await params
  const receipt = await getPublicReceipt(shareToken)
  if (!receipt) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  assertNoPii(receipt, 'public receipt')
  return NextResponse.json({ receipt })
}
