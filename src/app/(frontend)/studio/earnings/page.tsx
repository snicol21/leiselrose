import Link from 'next/link'
import { EmptyState } from '@/components/EmptyState'
import { StudioEarningsBoard } from '@/components/StudioEarningsBoard'
import { StudioEarningsCount } from '@/components/StudioEarningsCount'
import { StudioEarningsLayoutMemory } from '@/components/StudioEarningsLayoutMemory'
import styles from '@/components/StudioEarnings.module.css'
import {
  earningsChartLayout,
  earningsChartMonths,
  earningsReceivedChipLabel,
} from '@/lib/earnings-motion'
import { getStudioEarningsPageData } from '@/lib/studio-earnings-query'
import { studioEarningsBarsPreview, wantsEarningsBarsPreview } from '@/lib/studio-earnings-preview'

export default async function StudioEarningsPage({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string | string[] }>
}) {
  const params = await searchParams
  const preview = wantsEarningsBarsPreview(params.preview)
  const { analytics, earnings } = preview ? studioEarningsBarsPreview() : await getStudioEarningsPageData()
  const chipLabel = earningsReceivedChipLabel({
    monthCount: earnings.months.length,
    currentMonthKey: earnings.currentMonthKey,
    thisMonthReceivedCents: analytics.revenueThisMonthCents,
    months: earnings.months,
  })
  const layout = earningsChartLayout(earnings.months.length, chipLabel)
  const barCount = earningsChartMonths(earnings.months).length

  return (
    <>
      <StudioEarningsLayoutMemory layout={layout} barCount={barCount} />
      <h1 className="page-title">Earnings</h1>
      <p className="lede">Tap a set to open it.</p>
      <div className={`${styles.tileGrid} section`} data-earnings-layout={layout}>
        <div className={styles.statCell}>
          <div className="panel stat">
            <p className="meta">All-time received</p>
            <h2>
              <StudioEarningsCount cents={analytics.revenueAllTimeCents} />
            </h2>
          </div>
        </div>
        <div className={styles.statCell}>
          <div className="panel stat">
            <p className="meta">This month received</p>
            <h2>
              <StudioEarningsCount cents={analytics.revenueThisMonthCents} />
            </h2>
          </div>
          {chipLabel ? (
            <p className={styles.monthChip} data-earnings-chip={chipLabel}>
              {chipLabel}
            </p>
          ) : null}
        </div>
        <div className={styles.statCell}>
          <div className="panel stat">
            <p className="meta">All-time charged</p>
            <h2>
              <StudioEarningsCount cents={analytics.chargedAllTimeCents} />
            </h2>
          </div>
        </div>
        <div className={styles.statCell}>
          <div className="panel stat">
            <p className="meta">All-time tips</p>
            <h2>
              <StudioEarningsCount cents={analytics.tipsAllTimeCents} />
            </h2>
          </div>
        </div>
      </div>
      {earnings.months.length ? (
        <StudioEarningsBoard
          initialMonths={earnings.months}
          currentMonthKey={earnings.currentMonthKey}
          initialNextOffset={earnings.nextOffset}
          initialHasMore={earnings.hasMore}
          bestMonthKey={earnings.bestMonthKey}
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
