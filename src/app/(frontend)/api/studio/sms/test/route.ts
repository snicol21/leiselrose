import { jsonError, requireStaffPayload, studioPrivateJson } from '@/lib/http'
import { sendStudioTestSms } from '@/lib/studio-test-sms'

export async function POST(request: Request) {
  const staff = await requireStaffPayload()
  if (staff.error || !staff.user || !staff.payload) {
    return staff.error || jsonError('Studio access required.', 401)
  }

  const body = (await request.json().catch(() => ({}))) as { template?: unknown }
  const result = await sendStudioTestSms({
    payload: staff.payload,
    admin: staff.user,
    template: body.template,
  })

  if (!result.ok) return jsonError(result.error, result.statusCode)
  return studioPrivateJson({
    status: result.status,
    sentTo: result.sentTo,
    message: result.message,
    template: result.template,
  })
}
