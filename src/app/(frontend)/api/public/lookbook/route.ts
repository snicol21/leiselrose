import { NextResponse } from 'next/server'
import { getPublicLookbook } from '@/lib/queries'
import { assertNoPii } from '@/lib/privacy'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const sets = await getPublicLookbook({
    q: url.searchParams.get('q') || undefined,
    shape: url.searchParams.get('shape') || undefined,
    length: url.searchParams.get('length') || undefined,
    technique: url.searchParams.get('technique') || undefined,
    tag: url.searchParams.get('tag') || undefined,
    pick: url.searchParams.get('pick') || undefined,
  })
  assertNoPii(sets, 'public lookbook')
  return NextResponse.json({ sets })
}
