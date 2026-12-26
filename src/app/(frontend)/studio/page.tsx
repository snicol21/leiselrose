import Link from 'next/link'
import { EmptyState } from '@/components/EmptyState'
import { SetTagsEditor } from '@/components/SetTagsEditor'
import { StudioActivityFeed } from '@/components/StudioActivityFeed'
import { StudioSetRow } from '@/components/StudioSetRow'
import { computeStudioAnalytics, formatDate, formatDuration, formatMoney } from '@/lib/analytics'
import { getCurrentUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import { STUDIO_ACTIVITY_DASHBOARD_LIMIT } from '@/lib/studio-activity-feed'
import { getStudioActivityPage } from '@/lib/studio-activity-query'
import { toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export default async function StudioHomePage() {
  const payload = await getPayloadClient()
  const user = await getCurrentUser()
  const activity = await getStudioActivityPage({
    userId: user!.id,
    filter: 'all',
    page: 1,
    limit: STUDIO_ACTIVITY_DASHBOARD_LIMIT,
  })
  const sets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1000,
    depth: 1,
    sort: '-completedAt',
  })

  const analytics = computeStudioAnalytics(
    sets.docs.map((doc) => {
      const set = doc as NailSet
      const clientId =
        set.client == null ? '' : String(typeof set.client === 'object' ? set.client.id : set.client)
      return {
        clientId,
        completedAt: set.completedAt,
        priceCents: set.priceCents || 0,
        tipCents: set.tipCents || 0,
        durationMinutes: set.durationMinutes || 0,
        technique: set.technique || 'Unknown',
      }
    }),
  )

  const maxAvg = Math.max(...analytics.averageDurationByTechnique.map((row) => row.averageMinutes), 1)

  return (
    <>
      <h1 className="page-title">Studio home</h1>
      <StudioActivityFeed initial={activity} />
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/studio/sets/new">
          Log set
        </Link>
        <Link className="btn btn-ghost" href="/studio/sets">
          Browse all sets
        </Link>
      </div>
      <div className="stat-grid section">
        <div className="panel">
          <p className="meta">All-time received</p>
          <h2>{formatMoney(analytics.revenueAllTimeCents)}</h2>
        </div>
        <div className="panel">
          <p className="meta">This month received</p>
          <h2>{formatMoney(analytics.revenueThisMonthCents)}</h2>
        </div>
        <div className="panel">
          <p className="meta">All-time charged</p>
          <h2>{formatMoney(analytics.chargedAllTimeCents)}</h2>
        </div>
        <div className="panel">
          <p className="meta">All-time tips</p>
          <h2>{formatMoney(analytics.tipsAllTimeCents)}</h2>
        </div>
        <div className="panel">
          <p className="meta">Sets done</p>
          <h2>{analytics.totalSets}</h2>
        </div>
        <div className="panel">
          <p className="meta">Active / repeat clients</p>
          <h2>
            {analytics.activeClients} / {analytics.repeatClients}
          </h2>
        </div>
        <div className="panel">
          <p className="meta">Sets per week</p>
          <h2>{analytics.setsPerWeek}</h2>
        </div>
        <div className="panel">
          <p className="meta">Sets per month</p>
          <h2>{analytics.setsPerMonth}</h2>
        </div>
      </div>

      <section className="section">
        <h2>Average duration by technique</h2>
        <div className="stack">
          {analytics.averageDurationByTechnique.map((row) => (
            <div className="panel" key={row.technique}>
              <p>
                <strong>{row.technique}</strong> · {formatDuration(row.averageMinutes)} · {row.setCount} sets
              </p>
              <div className="bar" aria-hidden="true">
                <span style={{ width: `${(row.averageMinutes / maxAvg) * 100}%` }} />
              </div>
            </div>
          ))}
          {!analytics.averageDurationByTechnique.length ? (
            <p className="meta">Log a finished set to see timing by technique.</p>
          ) : null}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Recent sets</h2>
          <Link className="nav-link" href="/studio/sets">
            See all
          </Link>
        </div>
        <div className="stack">
          {sets.docs.slice(0, 12).map((doc) => {
            const set = toStudioSetRecord(doc as NailSet)
            return (
              <StudioSetRow
                key={set.id}
                id={set.id}
                title={set.title}
                photo={set.photos[0]}
                strip={set.detailStrip}
                sharePath={
                  set.featuredInLookbook
                    ? `/sets/${set.id}`
                    : set.receiptShareToken
                      ? `/sets/${set.id}?share=${set.receiptShareToken}`
                      : `/sets/${set.id}`
                }
                priceCents={set.priceCents}
                tipCents={set.tipCents}
                footer={
                  <SetTagsEditor
                    setId={set.id}
                    tags={set.tags}
                    colorTags={set.colorTags}
                    vibeTags={set.vibeTags}
                  />
                }
              >
                <h3>{set.title}</h3>
                <p className="meta">
                  {set.clientName || 'Unassigned'} · {formatDate(set.completedAt)}
                </p>
              </StudioSetRow>
            )
          })}
          {!sets.docs.length ? (
            <EmptyState
              title="No sets yet"
              body="Log a finished set to start the studio history."
              action={
                <Link className="btn btn-primary" href="/studio/sets/new">
                  Log set
                </Link>
              }
            />
          ) : null}
        </div>
      </section>
    </>
  )
}
