import type { Metadata } from 'next'
import { Suspense } from 'react'
import { DelayedLoadingHold } from '@/components/DelayedLoading'
import { LookbookBrowser } from '@/components/LookbookBrowser'
import { LookbookBrowserSkeleton } from '@/components/RouteSkeletons'
import { PageHeading } from '@/components/SectionHeading'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { getPublicLookbook, lookbookColorTags } from '@/lib/queries'
import { SITE_NAME } from '@/lib/site'
import '@/components/public-ux.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Lookbook',
  description: 'Browse finished Leisel Rose nail sets by shape, length, technique, color, or vibe.',
  openGraph: {
    title: `Lookbook · ${SITE_NAME}`,
    description: 'Browse finished Leisel Rose nail sets by shape, length, technique, color, or vibe.',
    url: '/lookbook',
    type: 'website',
    siteName: SITE_NAME,
  },
  twitter: {
    card: 'summary_large_image',
    title: `Lookbook · ${SITE_NAME}`,
    description: 'Browse finished Leisel Rose nail sets by shape, length, technique, color, or vibe.',
  },
}

export default async function LookbookPage() {
  const [sets, user] = await Promise.all([getPublicLookbook(), getCurrentUser()])
  const tags = lookbookColorTags(sets)

  return (
    <div className="lookbook-page">
      <PageHeading
        kicker="Public lookbook"
        title="Finished sets"
        lede="Search by shape, length, technique, color, or vibe. Client names stay private."
      />
      <Suspense
        fallback={
          <DelayedLoadingHold>
            <LookbookBrowserSkeleton />
          </DelayedLoadingHold>
        }
      >
        <LookbookBrowser sets={sets} colorTags={tags} canEdit={isStaff(user)} loaded />
      </Suspense>
    </div>
  )
}
