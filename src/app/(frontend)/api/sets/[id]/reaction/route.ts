import { NextResponse } from 'next/server'
import { clientIpFromHeaders } from '@/lib/client-ip'
import { jsonError, parsePositiveId } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'
import { createPayloadReactionStore } from '@/lib/set-reaction-store'
import {
  isVisitorId,
  mintVisitorId,
  readVisitorIdFromCookieHeader,
  toggleSetReaction,
  visitorCookieOptions,
} from '@/lib/set-reactions'
import { getCurrentUser } from '@/lib/auth'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const setId = parsePositiveId(id)
  if (setId == null) return jsonError('Set not found.', 404)

  const user = await getCurrentUser()
  let visitorId = readVisitorIdFromCookieHeader(request.headers.get('cookie'))
  let mintedVisitor = false
  if (!user?.id) {
    if (!isVisitorId(visitorId)) {
      visitorId = mintVisitorId()
      mintedVisitor = true
    }
  }

  const payload = await getPayloadClient()
  const result = await toggleSetReaction({
    store: createPayloadReactionStore(payload),
    setId,
    actor: {
      userId: user?.id ?? null,
      visitorId: user?.id ? null : visitorId,
    },
    user,
    ip: clientIpFromHeaders(request.headers),
    rateLimitAnonymous: !user?.id,
  })

  if (!result.ok) return jsonError(result.error, result.status)

  revalidateStudioPaths({ setId })
  const response = NextResponse.json(result.data)
  if (!user?.id && visitorId && (mintedVisitor || isVisitorId(visitorId))) {
    response.cookies.set('lr_visitor_id', visitorId, visitorCookieOptions())
  }
  return response
}
