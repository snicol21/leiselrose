import type { Metadata } from 'next'
import { LookbookBrowser } from '@/components/LookbookBrowser'
import { PageHeading } from '@/components/SectionHeading'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { lookbookLcpImage, lookbookQueryFromSearchParams } from '@/lib/lookbook-lcp'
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

export default async function LookbookPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [sets, user, params] = await Promise.all([getPublicLookbook(), getCurrentUser(), searchParams])
  const tags = lookbookColorTags(sets)
  const lcpImage = lookbookLcpImage(sets)
  const initialQuery = lookbookQueryFromSearchParams(params)

  return (
    <div className="lookbook-page">
      {lcpImage ? (
        <>
          <link
            rel="preload"
            as="image"
            href={lcpImage.mobileUrl}
            media="(max-width: 759px)"
            fetchPriority="high"
          />
          <link
            rel="preload"
            as="image"
            href={lcpImage.desktopUrl}
            media="(min-width: 760px)"
            fetchPriority="high"
          />
        </>
      ) : null}
      <PageHeading
        kicker="Public lookbook"
        title="Finished sets"
        lede="Search by shape, length, technique, color, or vibe. Client names stay private."
      />
      <LookbookBrowser
        sets={sets}
        colorTags={tags}
        canEdit={isStaff(user)}
        loaded
        initialQuery={initialQuery}
      />
    </div>
  )
}
