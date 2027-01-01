import { runAutomaticAppointmentReminders } from '@/lib/appointment-reminder-job'
import { requireCronSecret } from '@/lib/cron-auth'
import { studioPrivateJson } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'

export const maxDuration = 60

async function runReminders(request: Request) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const payload = await getPayloadClient()
  const counts = await runAutomaticAppointmentReminders(payload)
  return studioPrivateJson(counts)
}

export async function GET(request: Request) {
  return runReminders(request)
}

export async function POST(request: Request) {
  return runReminders(request)
}
