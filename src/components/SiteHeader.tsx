import { SiteHeaderClient } from './SiteHeaderClient'
import { getCurrentUser } from '@/lib/auth'

export async function SiteHeader() {
  const user = await getCurrentUser()
  return <SiteHeaderClient user={user ? { role: user.role } : null} />
}
