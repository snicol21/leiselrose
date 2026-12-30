import { NextResponse } from 'next/server'
import { jsonError } from '@/lib/http'
import { sendStudioSetReceiptSms } from '@/lib/studio-receipt-sms'
import { requireStaffNailSet } from '@/lib/studio-route'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const loaded = await requireStaffNailSet(id)
  if (loaded.error) return loaded.error
  if (!loaded.payload || !loaded.set) return jsonError('Set not found.', 404)

  const result = await sendStudioSetReceiptSms(loaded.payload, loaded.set)
  if (!result.ok) return jsonError(result.error, result.statusCode)
  return NextResponse.json({
    status: result.status,
    message: result.message,
    previouslySent: result.previouslySent,
    buttonLabel: result.buttonLabel,
  })
}
