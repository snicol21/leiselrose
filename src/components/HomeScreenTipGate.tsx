import { getCurrentUser } from '@/lib/auth'
import { HomeScreenTip } from './HomeScreenTip'

export async function HomeScreenTipGate() {
  const user = await getCurrentUser()
  if (!user || user.role !== 'client' || user.homeScreenTipDismissedAt) return null
  return <HomeScreenTip />
}
