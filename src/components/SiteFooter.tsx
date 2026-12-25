import { SiteFooterClient } from '@/components/SiteFooterClient'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'

export async function SiteFooter() {
  const user = await getCurrentUser()
  const staff = isStaff(user)
  const client = user?.role === 'client'

  return <SiteFooterClient client={client} staff={staff} signedIn={Boolean(user)} />
}
