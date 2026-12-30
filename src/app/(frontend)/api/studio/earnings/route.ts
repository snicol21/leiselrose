import { requireStaffRequest, studioPrivateJson, jsonError } from '@/lib/http'
import { getStudioEarningsMonthPage } from '@/lib/studio-earnings-query'
import { STUDIO_EARNINGS_MONTH_PAGE_SIZE } from '@/lib/analytics'

export async function GET(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const url = new URL(request.url)
  const offset = Number(url.searchParams.get('offset') || '0')
  if (!Number.isFinite(offset) || offset < 0) {
    return jsonError('Choose a valid month offset.')
  }

  const page = await getStudioEarningsMonthPage({
    offset,
    limit: STUDIO_EARNINGS_MONTH_PAGE_SIZE,
  })
  return studioPrivateJson(page)
}
