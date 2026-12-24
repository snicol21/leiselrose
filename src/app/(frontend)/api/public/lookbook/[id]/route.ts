import { NextResponse } from 'next/server'
import { getPublicLookbookSet } from '@/lib/queries'
import { assertNoPii } from '@/lib/privacy'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const set = await getPublicLookbookSet(id)
  if (!set) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  assertNoPii(set, 'public lookbook set')
  return NextResponse.json({ set })
}
