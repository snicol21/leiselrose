import { NextResponse } from 'next/server'
import { getPublicShareSet } from '@/lib/queries'
import { assertNoPii } from '@/lib/privacy'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const share = new URL(request.url).searchParams.get('share')
  const set = await getPublicShareSet(id, share)
  if (!set) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  assertNoPii(set, 'public share set')
  return NextResponse.json({ set })
}
