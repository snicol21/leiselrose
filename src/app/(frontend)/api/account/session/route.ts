import { getCurrentUser } from '@/lib/auth'
import { studioPrivateJson } from '@/lib/http'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return studioPrivateJson({ role: null, homeScreenTip: false })
  }
  return studioPrivateJson({
    role: user.role,
    homeScreenTip: user.role === 'client' && !user.homeScreenTipDismissedAt,
  })
}
