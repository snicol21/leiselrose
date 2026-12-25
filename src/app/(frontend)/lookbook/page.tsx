import { Suspense } from 'react'
import { LookbookBrowser } from '@/components/LookbookBrowser'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { getPublicLookbook, lookbookTags } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export default async function LookbookPage() {
  const [sets, user] = await Promise.all([getPublicLookbook(), getCurrentUser()])
  const tags = lookbookTags(sets)

  return (
    <>
      <p className="kicker">Public lookbook</p>
      <h1 className="page-title">Finished sets</h1>
      <p className="lede">Search by shape, length, technique, color, or vibe. Client names stay private.</p>
      <Suspense>
        <LookbookBrowser sets={sets} colorTags={tags} canEdit={isStaff(user)} />
      </Suspense>
    </>
  )
}
