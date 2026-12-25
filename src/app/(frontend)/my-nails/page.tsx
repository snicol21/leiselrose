import { redirect } from 'next/navigation'
import { ClientNailsBoard } from '@/components/ClientNailsBoard'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import type { NailSet } from '@/payload-types'

export const dynamic = 'force-dynamic'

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

  return (
    <>
      <p className="kicker">Client portal</p>
      <h1 className="page-title">My nails</h1>
      <p className="lede">
        {isStaff(user)
          ? 'Your own finished sets and receipts live here, even while you are signed in as studio staff.'
          : 'Your finished sets, notes, and photo-card receipts live here.'}
      </p>
      <ClientNailsBoard
        sets={result.docs as NailSet[]}
        emptyBody={
          isStaff(user)
            ? 'When a set is tagged to your own client record, it will appear here with photos and receipts.'
            : 'After your appointment, finished sets and photo-card receipts will appear here.'
        }
      />
    </>
  )
}
