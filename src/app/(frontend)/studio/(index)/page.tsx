import Link from 'next/link'
import { redirect } from 'next/navigation'
import { EmptyState } from '@/components/EmptyState'
import { HomepageSpotlightCard } from '@/components/HomepageSpotlightCard'
import { StudioActivityFeed } from '@/components/StudioActivityFeed'
import { StudioSetRow } from '@/components/StudioSetRow'
import earningsStyles from '@/components/StudioEarnings.module.css'
import { computeStudioAnalytics, formatDate, formatDisplayMoney } from '@/lib/analytics'
import { getCurrentUser } from '@/lib/auth'
import { collectCustomSpotlightTags, featuredLookbookTagSets } from '@/lib/homepage-spotlight'
import { getHomepageSpotlightSettings } from '@/lib/queries'
import { getPayloadClient } from '@/lib/payload'
import { freeformTagsOf } from '@/lib/studio-sets'
import { STUDIO_ACTIVITY_DASHBOARD_LIMIT } from '@/lib/studio-activity-feed'
import { getStudioActivityPage } from '@/lib/studio-activity-query'
import { shareImageUrl } from '@/lib/media'
import { attachStudioHeartCounts } from '@/lib/set-reaction-store'
import { sortMostLoved } from '@/lib/set-reactions'
import { toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'
import '@/components/section-head.css'

export default async function StudioHomePage() {
  const payload = await getPayloadClient()
  const user = await getCurrentUser()
  if (!user) redirect('/login?next=/studio')
  const activity = await getStudioActivityPage({
    userId: user.id,
    filter: 'all',
    page: 1,
    limit: STUDIO_ACTIVITY_DASHBOARD_LIMIT,
  })
  const [sets, spotlight] = await Promise.all([
    payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      limit: 1000,
      depth: 1,
      sort: '-completedAt',
    }),
    getHomepageSpotlightSettings(),
  ])
  const studioSets = sets.docs.map((doc) => doc as NailSet)
  const studioSetRecords = await attachStudioHeartCounts(studioSets.map((set) => toStudioSetRecord(set)))
  const mostLovedSets = sortMostLoved(studioSetRecords.filter((set) => set.heartCount >= 1)).slice(0, 5)
  const customSpotlightTags = collectCustomSpotlightTags(
    studioSets.map((set) => ({
      colorTags: freeformTagsOf(set.colorTags),
      vibeTags: freeformTagsOf(set.vibeTags),
    })),
  )
  const featuredSpotlightSets = featuredLookbookTagSets(
    studioSets
      .filter((set) => set.featuredInLookbook)
      .map((set) => ({
        featuredInLookbook: set.featuredInLookbook,
        photos: set.photos,
        tags: set.tags,
        colorTags: set.colorTags,
        vibeTags: set.vibeTags,
      })),
  )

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
      }
    }),
  )

  return (
    <>
      <h1 className="page-title">Studio home</h1>
      <StudioActivityFeed initial={activity} />
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/studio/sets/new">
          + Add set
        </Link>
        <Link className="btn btn-ghost" href="/studio/sets">
          Browse all sets
        </Link>
      </div>
      <section className="section">
        <div className="section-head">
          <h2>Earnings</h2>
          <Link className={`section-head-link ${earningsStyles.monthLink}`} href="/studio/earnings">
            By month <span aria-hidden="true">›</span>
          </Link>
        </div>
        <div className="stat-grid">
          <Link className={`panel ${earningsStyles.statLink}`} href="/studio/earnings">
            <p className="meta">All-time received</p>
            <h2>{formatDisplayMoney(analytics.revenueAllTimeCents) || 'None'}</h2>
            <span className={earningsStyles.statCue} aria-hidden="true">
              ›
            </span>
          </Link>
          <Link className={`panel ${earningsStyles.statLink}`} href="/studio/earnings">
            <p className="meta">This month received</p>
            <h2>{formatDisplayMoney(analytics.revenueThisMonthCents) || 'None'}</h2>
            <span className={earningsStyles.statCue} aria-hidden="true">
              ›
            </span>
          </Link>
          <Link className={`panel ${earningsStyles.statLink}`} href="/studio/earnings">
            <p className="meta">All-time charged</p>
            <h2>{formatDisplayMoney(analytics.chargedAllTimeCents) || 'None'}</h2>
            <span className={earningsStyles.statCue} aria-hidden="true">
              ›
            </span>
          </Link>
          <Link className={`panel ${earningsStyles.statLink}`} href="/studio/earnings">
            <p className="meta">All-time tips</p>
            <h2>{formatDisplayMoney(analytics.tipsAllTimeCents) || 'None'}</h2>
            <span className={earningsStyles.statCue} aria-hidden="true">
              ›
            </span>
          </Link>
        </div>
      </section>
      <div className="stat-grid section">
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

      <HomepageSpotlightCard
        initial={spotlight}
        customTags={customSpotlightTags}
        featuredSets={featuredSpotlightSets}
      />

      {mostLovedSets.length ? (
        <section className="section">
          <div className="section-head">
            <h2>Most loved sets</h2>
            <Link className="section-head-link" href="/studio/sets?sort=loved">
              See all <span aria-hidden="true">›</span>
            </Link>
          </div>
          <div className="stack">
            {mostLovedSets.map((set) => (
              <StudioSetRow
                key={set.id}
                id={set.id}
                title={set.title}
                photo={set.photos[0]}
                sharePhotoUrl={shareImageUrl(set.photos)}
                sharePath={
                  set.featuredInLookbook
                    ? `/sets/${set.id}`
                    : set.receiptShareToken
                      ? `/sets/${set.id}?share=${set.receiptShareToken}`
                      : `/sets/${set.id}`
                }
                priceCents={set.priceCents}
                tipCents={set.tipCents}
                tags={set.tags}
                colorTags={set.colorTags}
                vibeTags={set.vibeTags}
                heartCount={set.heartCount}
                headingLevel={3}
              >
                <p className="meta">
                  {set.clientName || 'Unassigned'} · {formatDate(set.completedAt)}
                </p>
              </StudioSetRow>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2>Recent sets</h2>
          <Link className="section-head-link" href="/studio/sets">
            See all <span aria-hidden="true">›</span>
          </Link>
        </div>
        <div className="stack">
          {studioSetRecords.slice(0, 12).map((set) => {
            return (
              <StudioSetRow
                key={set.id}
                id={set.id}
                title={set.title}
                photo={set.photos[0]}
                sharePhotoUrl={shareImageUrl(set.photos)}
                sharePath={
                  set.featuredInLookbook
                    ? `/sets/${set.id}`
                    : set.receiptShareToken
                      ? `/sets/${set.id}?share=${set.receiptShareToken}`
                      : `/sets/${set.id}`
                }
                priceCents={set.priceCents}
                tipCents={set.tipCents}
                tags={set.tags}
                colorTags={set.colorTags}
                vibeTags={set.vibeTags}
                heartCount={set.heartCount}
                headingLevel={3}
              >
                <p className="meta">
                  {set.clientName || 'Unassigned'} · {formatDate(set.completedAt)}
                </p>
              </StudioSetRow>
            )
          })}
          {!sets.docs.length ? (
            <EmptyState
              title="No sets yet"
              body="Add a finished set to start the studio history."
              action={
                <Link className="btn btn-primary" href="/studio/sets/new">
                  + Add set
                </Link>
              }
            />
          ) : null}
        </div>
      </section>
    </>
  )
}
