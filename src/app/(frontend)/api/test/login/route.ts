import { NextResponse } from 'next/server'
import { getPayloadClient } from '@/lib/payload'
import { issueUserSession, sessionCookieOptions } from '@/lib/session'
import { canUseTestLogin } from '@/lib/test-mode'
import {
  INTEGRATION_CLIENT_EMAIL,
  INTEGRATION_STAFF_EMAIL,
} from '@/lib/integration-fixtures'
import type { User } from '@/payload-types'

export const dynamic = 'force-dynamic'

function hidden() {
  return NextResponse.json({ error: 'Not found' }, { status: 404 })
}

async function findFixtureUser(email: string): Promise<User | null> {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'users',
    overrideAccess: true,
    limit: 1,
    where: { email: { equals: email } },
  })
  return (found.docs[0] as User | undefined) ?? null
}

export async function GET() {
  if (!canUseTestLogin()) return hidden()
  return NextResponse.json({ ok: true })
}

export async function POST(request: Request) {
  if (!canUseTestLogin()) return hidden()

  const body = (await request.json().catch(() => ({}))) as { as?: string }
  const as = body.as === 'client' ? 'client' : body.as === 'staff' ? 'staff' : ''
  if (!as) {
    return NextResponse.json({ error: 'as must be staff or client.' }, { status: 400 })
  }

  const email = as === 'staff' ? INTEGRATION_STAFF_EMAIL : INTEGRATION_CLIENT_EMAIL
  const user = await findFixtureUser(email)
  if (!user) {
    return NextResponse.json({ error: 'Seed the integration fixtures first.' }, { status: 409 })
  }
  if (as === 'client' && user.accountEnabled !== true) {
    return NextResponse.json({ error: 'Seeded client is not enabled.' }, { status: 409 })
  }

  const payload = await getPayloadClient()
  const session = await issueUserSession(payload, user)
  const response = NextResponse.json({
    user: {
      id: user.id,
      role: user.role,
      email: user.email,
    },
  })
  response.cookies.set('payload-token', session.token, sessionCookieOptions())
  return response
}
