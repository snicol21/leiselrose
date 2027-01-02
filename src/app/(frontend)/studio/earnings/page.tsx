import Link from 'next/link'
import { EmptyState } from '@/components/EmptyState'
import { StudioEarningsBoard } from '@/components/StudioEarningsBoard'
import { StudioEarningsCount } from '@/components/StudioEarningsCount'
import styles from '@/components/StudioEarnings.module.css'
import { getStudioEarningsPageData } from '@/lib/studio-earnings-query'

export default async function StudioEarningsPage() {
  const { analytics, earnings } = await getStudioEarningsPageData()

  return (
    <>
      <h1 className="page-title">Earnings</h1>
      <p className="lede">Tap a set to open it.</p>
      <div className={`${styles.tileGrid} section`}>
        <div className="panel stat">
          <p className="meta">All-time received</p>
          <h2>
            <StudioEarningsCount cents={analytics.revenueAllTimeCents} />
          </h2>
        </div>
        <div className="panel stat">
          <p className="meta">This month received</p>
          <h2>
            <StudioEarningsCount cents={analytics.revenueThisMonthCents} />
          </h2>
        </div>
        <div className="panel stat">
          <p className="meta">All-time charged</p>
          <h2>
            <StudioEarningsCount cents={analytics.chargedAllTimeCents} />
          </h2>
        </div>
        <div className="panel stat">
          <p className="meta">All-time tips</p>
          <h2>
            <StudioEarningsCount cents={analytics.tipsAllTimeCents} />
          </h2>
        </div>
      </div>
      {earnings.months.length ? (
        <StudioEarningsBoard
          initialMonths={earnings.months}
          currentMonthKey={earnings.currentMonthKey}
          initialNextOffset={earnings.nextOffset}
          initialHasMore={earnings.hasMore}
        />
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
