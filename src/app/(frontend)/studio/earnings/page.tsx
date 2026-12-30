import Link from 'next/link'
import { EmptyState } from '@/components/EmptyState'
import { StudioEarningsBoard } from '@/components/StudioEarningsBoard'
import styles from '@/components/StudioEarnings.module.css'
import {
  computeStudioAnalytics,
  formatDisplayMoney,
  groupStudioEarningsByMonth,
} from '@/lib/analytics'
import { getFirstName } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import type { NailSet, User } from '@/payload-types'

function clientFirstNameOf(set: NailSet): string {
  if (set.client && typeof set.client === 'object') {
    return getFirstName(set.client as User) || 'Unassigned'
  }
  return 'Unassigned'
}

export default async function StudioEarningsPage() {
  const payload = await getPayloadClient()
  const sets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1000,
    depth: 1,
    sort: '-completedAt',
  })
  const studioSets = sets.docs.map((doc) => doc as NailSet)
  const analytics = computeStudioAnalytics(
    studioSets.map((set) => ({
      clientId: set.client == null ? '' : String(typeof set.client === 'object' ? set.client.id : set.client),
      completedAt: set.completedAt,
      priceCents: set.priceCents || 0,
      tipCents: set.tipCents || 0,
    })),
  )
  const earnings = groupStudioEarningsByMonth(
    studioSets.map((set) => ({
      id: set.id,
      title: set.title,
      completedAt: set.completedAt,
      priceCents: set.priceCents || 0,
      tipCents: set.tipCents || 0,
      clientFirstName: clientFirstNameOf(set),
    })),
  )

  return (
    <>
      <h1 className="page-title">Earnings</h1>
      <p className="lede">Tap a set to open it.</p>
      <div className={`${styles.tileGrid} section`}>
        <div className="panel">
          <p className="meta">All-time received</p>
          <h2>{formatDisplayMoney(analytics.revenueAllTimeCents) || 'None'}</h2>
        </div>
        <div className="panel">
          <p className="meta">This month received</p>
          <h2>{formatDisplayMoney(analytics.revenueThisMonthCents) || 'None'}</h2>
        </div>
        <div className="panel">
          <p className="meta">All-time charged</p>
          <h2>{formatDisplayMoney(analytics.chargedAllTimeCents) || 'None'}</h2>
        </div>
        <div className="panel">
          <p className="meta">All-time tips</p>
          <h2>{formatDisplayMoney(analytics.tipsAllTimeCents) || 'None'}</h2>
        </div>
      </div>
      {earnings.months.length ? (
        <StudioEarningsBoard months={earnings.months} currentMonthKey={earnings.currentMonthKey} />
      ) : (
        <EmptyState
          title="No sets yet"
          body="Add a finished set to start the earnings history."
          action={
            <Link className="btn btn-primary" href="/studio/sets/new">
              + Add set
            </Link>
          }
        />
      )}
    </>
  )
}
