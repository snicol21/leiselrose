import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { studioPreviewMetadata } from '@/lib/og-share'
import { isPreviewImageRequest } from '@/lib/preview-request'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = studioPreviewMetadata()

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  if (await isPreviewImageRequest()) return children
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
