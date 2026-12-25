import { redirect } from 'next/navigation'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'

export const dynamic = 'force-dynamic'

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect('/login?next=/studio')
  if (!isStaff(user)) redirect('/my-nails')

  return (
    <div className="studio-shell">
      <p className="kicker studio-kicker">Studio admin</p>
      {children}
    </div>
  )
}
