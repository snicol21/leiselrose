import { getCurrentUser } from '@/lib/auth'
import { jsonError, studioPrivateJson } from '@/lib/http'
import { getPayloadClient } from '@/lib/payload'

export async function POST() {
  const user = await getCurrentUser()
  if (!user) return jsonError('Sign in required.', 401)
  if (user.role !== 'client') return jsonError('Client access required.', 403)

  const payload = await getPayloadClient()
  await payload.update({
    collection: 'users',
    id: user.id,
    overrideAccess: true,
    data: {
      homeScreenTipDismissedAt: new Date().toISOString(),
    },
  })

  return studioPrivateJson({ dismissed: true })
}
