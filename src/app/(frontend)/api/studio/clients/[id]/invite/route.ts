import { NextResponse } from 'next/server'
import { sendWelcomeText } from '@/lib/client-invites'
import { requireStaffClientRequest } from '@/lib/studio-route'

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await requireStaffClientRequest(params)
  if (staff.error) return staff.error
  const body = await request.json().catch(() => ({}))

  const welcome = await sendWelcomeText({
    payload: staff.payload,
    client: staff.client,
    sendSms: Boolean(body.sendSms),
  })

  return NextResponse.json(welcome)
}
