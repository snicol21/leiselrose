import Link from 'next/link'
import { CardPhotoActions } from '@/components/CardPhotoActions'
import { EmptyState } from '@/components/EmptyState'
import { SetTagsEditor } from '@/components/SetTagsEditor'
import { StudioActivityFeed } from '@/components/StudioActivityFeed'
import { computeStudioAnalytics, formatDate, formatDuration, formatMoney } from '@/lib/analytics'
import { getCurrentUser } from '@/lib/auth'
import { getPayloadClient } from '@/lib/payload'
import { STUDIO_ACTIVITY_DASHBOARD_LIMIT } from '@/lib/studio-activity-feed'
import { getStudioActivityPage } from '@/lib/studio-activity-query'
import { mediaUrl } from '@/lib/privacy'
import type { Media, NailSet } from '@/payload-types'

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
        durationMinutes: set.durationMinutes || 0,
        technique: set.technique || 'Unknown',
      }
    }),
  )

  const maxAvg = Math.max(...analytics.averageDurationByTechnique.map((row) => row.averageMinutes), 1)

  return (
    <>
      <h1 className="page-title">Business tracker</h1>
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
          <p className="meta">All-time revenue</p>
          <h2>{formatMoney(analytics.revenueAllTimeCents)}</h2>
        </div>
        <div className="panel">
          <p className="meta">This month</p>
          <h2>{formatMoney(analytics.revenueThisMonthCents)}</h2>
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
            const set = doc as NailSet
            const clientName =
              set.client && typeof set.client === 'object' ? set.client.displayName : 'Unassigned'
            const photo = mediaUrl((Array.isArray(set.photos) ? set.photos[0] : null) as Media | null)
            return (
              <article className="panel set-row" key={set.id}>
                <div className="card-media set-row-media">
                  {photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="set-row-thumb" src={photo.url} alt={photo.alt} />
                  ) : (
                    <div className="set-row-thumb" />
                  )}
                  <CardPhotoActions
                    title={set.title}
                    sharePath={
                      set.featuredInLookbook
                        ? `/sets/${set.id}`
                        : set.receiptShareToken
                          ? `/sets/${set.id}?share=${set.receiptShareToken}`
                          : `/sets/${set.id}`
                    }
                    editHref={`/studio/sets/${set.id}`}
                  />
                </div>
                <div>
                <h3>{set.title}</h3>
                <p className="meta">
                  {clientName} · {formatDate(set.completedAt)} · {formatMoney(set.priceCents || 0)}
                </p>
                <SetTagsEditor setId={set.id} tags={set.tags || []} />
                </div>
              </article>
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
