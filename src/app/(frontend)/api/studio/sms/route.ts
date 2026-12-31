import { NextResponse } from 'next/server'
import { requireStaffRequest } from '@/lib/http'
import { getStudioSmsLogPage } from '@/lib/studio-sms-query'

export async function GET(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const url = new URL(request.url)
  const page = await getStudioSmsLogPage({
    page: url.searchParams.get('page'),
    limit: url.searchParams.get('limit'),
    kind: url.searchParams.get('kind'),
    status: url.searchParams.get('status'),
    q: url.searchParams.get('q'),
    id: url.searchParams.get('id'),
  })
  return NextResponse.json(page)
}
