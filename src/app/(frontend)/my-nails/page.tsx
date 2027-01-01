import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ClientBudBloom } from '@/components/ClientBudBloom'
import { ClientNailsBoard } from '@/components/ClientNailsBoard'
import { FavoritedSetsStrip } from '@/components/FavoritedSetsStrip'
import { ReferralShareCard } from '@/components/ReferralShareCard'
import { PageHeading, SectionHeading } from '@/components/SectionHeading'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import { greetingFirstName } from '@/lib/names'
import { ensureUserReferralCode } from '@/lib/referral-code'
import { getFavoritedSetsForUser } from '@/lib/set-reaction-store'
import type { NailSet } from '@/payload-types'
import '@/components/section-head.css'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'My nails',
  description: 'Your finished Leisel Rose sets, ready to share.',
  robots: { index: false, follow: false },
}

export default async function MyNailsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?next=/my-nails')
  if (user.role !== 'client' && !isStaff(user)) redirect('/login?next=/my-nails')

  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'nail-sets',
    depth: 1,
    limit: 100,
    sort: '-completedAt',
    where: { client: { equals: user.id } },
    overrideAccess: true,
  })

  const greeting = greetingFirstName(user)
  const referralCode = await ensureUserReferralCode(payload, user)
  const favoritedSets = await getFavoritedSetsForUser(user)

  return (
    <>
      <PageHeading
        kicker="Your Leisel Rose sets"
        title={
          <span className="client-name-heading">
            Hi {greeting}
            <ClientBudBloom clientId={user.id} createdAt={user.createdAt} />
          </span>
        }
        lede={
          isStaff(user)
            ? 'Your own finished sets live here, even while you are signed in as studio staff. Share a set, or browse the lookbook for the next idea.'
            : 'These are your finished sets. Share them with friends, or browse the lookbook for inspiration for your next visit.'
        }
      />
      <div className="hero-actions">
        <Link className="btn btn-ghost" href="/lookbook">
          Browse the lookbook
        </Link>
      </div>
      <ReferralShareCard code={referralCode} />
      <ClientNailsBoard
        sets={(result.docs as NailSet[]).map((set) => ({ ...set, notes: null, tipCents: null }))}
        showEmptyLookbookLink={false}
        emptyBody={
          isStaff(user)
            ? 'When a set is tagged to your own client record, it will appear here with photos and a share button.'
            : 'After your appointment, finished sets will appear here with photos and a share button.'
        }
        loaded
      />
      <FavoritedSetsStrip
        sets={favoritedSets}
        canEdit={isStaff(user)}
        heading={<SectionHeading title="Favorited sets" />}
      />
    </>
  )
}
