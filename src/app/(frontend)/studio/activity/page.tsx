import { redirect } from 'next/navigation'
import { StudioActivityBrowser } from '@/components/StudioActivityBrowser'
import { getCurrentUser } from '@/lib/auth'
import { STUDIO_ACTIVITY_PAGE_SIZE } from '@/lib/studio-activity-feed'
import { getStudioActivityPage } from '@/lib/studio-activity-query'

export const dynamic = 'force-dynamic'

export default async function StudioActivityPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?next=/studio')
  const feed = await getStudioActivityPage({
    userId: user.id,
    filter: 'all',
    page: 1,
    limit: STUDIO_ACTIVITY_PAGE_SIZE,
  })

  return <StudioActivityBrowser initial={feed} />
}
