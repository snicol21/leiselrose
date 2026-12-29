import { requireCronSecret } from '@/lib/cron-auth'
import { studioPrivateJson } from '@/lib/http'
import { selfHealMediaDerivatives } from '@/lib/media-self-heal'
import { getPayloadClient } from '@/lib/payload'
import { revalidateStudioPaths } from '@/lib/revalidate'

export const maxDuration = 60

async function runSelfHeal(request: Request) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const payload = await getPayloadClient()
  const counts = await selfHealMediaDerivatives(payload)
  if (counts.fixed > 0) revalidateStudioPaths()
  return studioPrivateJson(counts)
}

export async function GET(request: Request) {
  return runSelfHeal(request)
}

export async function POST(request: Request) {
  return runSelfHeal(request)
}
