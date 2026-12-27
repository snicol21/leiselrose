import Link from 'next/link'
import { StudioSetsBrowser } from '@/components/StudioSetsBrowser'
import { getPayloadClient } from '@/lib/payload'
import { attachStudioHeartCounts } from '@/lib/set-reaction-store'
import { toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export default async function StudioSetsPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string; sort?: string }>
}) {
  const { clientId, sort } = await searchParams
  const requestedId = clientId ? Number(clientId) : NaN
  const payload = await getPayloadClient()
  const sets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1000,
    depth: 1,
    sort: '-completedAt',
  })

  return (
    <>
      <h1 className="page-title">All sets</h1>
      <p className="lede">Find any Lookbook set or paid visit, then open it to edit details, photos, and payment.</p>
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/studio/sets/new">
          Log set
        </Link>
      </div>
      <StudioSetsBrowser
        sets={await attachStudioHeartCounts(sets.docs.map((doc) => toStudioSetRecord(doc as NailSet)))}
        clientId={Number.isFinite(requestedId) && requestedId > 0 ? requestedId : null}
        initialSort={sort === 'loved' ? 'loved' : 'newest'}
        loaded
      />
    </>
  )
}
