import { NextResponse } from 'next/server'
import { parseHomepageSpotlightPatch } from '@/lib/homepage-spotlight'
import { readHomepageSpotlight, writeHomepageSpotlight } from '@/lib/homepage-spotlight-store'
import { jsonError, requireStaffRequest } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'

export async function GET() {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error
  const payload = await getPayloadClient()
  const settings = await readHomepageSpotlight(payload)
  return NextResponse.json({ settings })
}

export async function PATCH(request: Request) {
  const auth = await requireStaffRequest()
  if (auth.error) return auth.error

  const body = await request.json().catch(() => null)
  const parsed = parseHomepageSpotlightPatch(body)
  if (!parsed.ok) return jsonError(parsed.error)

  const payload = await getPayloadClient()
  try {
    const settings = await writeHomepageSpotlight(payload, parsed.data)
    revalidateStudioPaths()
    return NextResponse.json({ settings })
  } catch {
    return jsonError('Could not save homepage spotlight settings.', 500)
  }
}
