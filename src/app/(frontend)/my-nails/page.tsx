import Link from 'next/link'
import { redirect } from 'next/navigation'
import { EmptyState } from '@/components/EmptyState'
import { formatDate, formatDuration, formatMoney } from '@/lib/analytics'
import { getCurrentUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import { mediaUrl } from '@/lib/privacy'
import type { Media, NailSet } from '@/payload-types'

export const dynamic = 'force-dynamic'

export default async function MyNailsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/login?next=/my-nails')
  if (user.role !== 'client') redirect('/studio')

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
      <p className="lede">Your finished sets, notes, and photo-card receipts live here.</p>
      <div className="timeline">
        {result.docs.map((doc) => {
          const set = doc as NailSet
          const photo = mediaUrl((set.photos?.[0] as Media) || null)
          return (
            <article className="timeline-card" key={set.id}>
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="card-photo" src={photo.url} alt={photo.alt} />
              ) : null}
              <h3>{set.title}</h3>
              <p className="meta">
                {[formatDate(set.completedAt), set.shape, set.length, set.technique].filter(Boolean).join(' · ')}
              </p>
              <p className="meta">
                {[set.durationMinutes ? formatDuration(set.durationMinutes) : '', formatMoney(set.priceCents || 0)]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {set.notes ? <p>{set.notes}</p> : null}
              {set.receiptShareToken ? (
                <Link className="btn btn-primary" href={`/receipt/${set.receiptShareToken}`}>
                  Open receipt
                </Link>
              ) : null}
            </article>
          )
        })}
      </div>
      {!result.docs.length ? (
        <EmptyState
          title="No sets yet"
          body="After your appointment, finished sets and photo-card receipts will appear here."
        />
      ) : null}
    </>
  )
}
