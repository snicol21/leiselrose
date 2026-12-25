import { NextResponse } from 'next/server'
import { requireStaffRequest } from '@/lib/http'
import { getStudioActivityPage } from '@/lib/studio-activity-query'

export async function GET(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const url = new URL(request.url)
  const page = await getStudioActivityPage({
    userId: auth.user.id,
    filter: url.searchParams.get('filter'),
    page: url.searchParams.get('page'),
    limit: url.searchParams.get('limit'),
  })
  return NextResponse.json(page)
}
