import { redirect } from 'next/navigation'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function PayloadAdminGuardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (user && !isStaff(user)) redirect('/my-nails')
  return children
}
