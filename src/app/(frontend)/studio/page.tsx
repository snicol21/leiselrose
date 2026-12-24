import { computeStudioAnalytics, formatDuration, formatMoney } from '@/lib/analytics'
import { getPayloadClient } from '@/lib/payload'
import type { NailSet } from '@/payload-types'

export default async function StudioHomePage() {
  const payload = await getPayloadClient()
  const sets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    limit: 1000,
    depth: 0,
  })

  const analytics = computeStudioAnalytics(
    sets.docs.map((doc) => {
      const set = doc as NailSet
      return {
        clientId: String(typeof set.client === 'object' ? set.client.id : set.client),
        completedAt: set.completedAt,
        priceCents: set.priceCents,
        durationMinutes: set.durationMinutes,
        technique: set.technique,
      }
    }),
  )

  const maxAvg = Math.max(...analytics.averageDurationByTechnique.map((row) => row.averageMinutes), 1)

  return (
    <>
      <h1 className="page-title">Business tracker</h1>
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
    </>
  )
}
