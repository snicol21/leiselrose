import Link from 'next/link'
import { BloomLogo } from '@/components/BloomLogo'
import { EmptyState } from '@/components/EmptyState'
import { HomeSecondaryCta } from '@/components/HomeSecondaryCta'
import { HomeSetCard } from '@/components/HomeSetCard'
import { PickStrip } from '@/components/PickStrip'
import { SectionHeading } from '@/components/SectionHeading'
import { leiselsPicksSeeAllHref } from '@/lib/lookbook-filters'
import { getHomepageSpotlight, getLeiselsPicks, getPublicLookbook } from '@/lib/queries'
import { getMostLovedSets } from '@/lib/set-reactions'
import '@/components/section-head.css'

export const revalidate = 60

const PUBLIC_HOME = { personalized: false } as const

export default async function HomePage() {
  const [picks, lookbook, spotlight] = await Promise.all([
    getLeiselsPicks(PUBLIC_HOME),
    getPublicLookbook({}, PUBLIC_HOME),
    getHomepageSpotlight(PUBLIC_HOME),
  ])
  const mostLoved = getMostLovedSets(lookbook)

  return (
    <>
      <link rel="preload" as="image" href="/brand/leisel-rose-wordmark.png" />
      <section className="hero">
        <div>
          <p className="kicker">Custom nail studio</p>
          <h1>Hand-painted nails, made just for you.</h1>
          <p className="lede">
            Welcome to Leisel Rose. Custom Gel-X, builder gel, and fun hand-painted sets. Browse the
            lookbook for inspo, or sign in to view your nail history.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" href="/lookbook">
              Explore the lookbook
            </Link>
            <HomeSecondaryCta />
          </div>
        </div>
        <div className="panel hero-emblem">
          <BloomLogo />
          <p className="meta" style={{ textAlign: 'center', marginTop: 16 }}>
            Made from scratch, one set at a time.
          </p>
        </div>
      </section>

      {spotlight.settings.spotlightEnabled && spotlight.sets.length ? (
        <section className="section">
          <SectionHeading
            title={spotlight.settings.spotlightTitle}
            action={
              <Link className="section-head-link" href={spotlight.seeAllHref}>
                See all <span aria-hidden="true">›</span>
              </Link>
            }
          />
          <PickStrip>
            {spotlight.sets.map((set, index) => (
              <HomeSetCard key={set.id} set={set} eager={index < 2} />
            ))}
          </PickStrip>
        </section>
      ) : null}

      <section className="section">
        <SectionHeading
          title="Leisel&apos;s picks"
          action={
            <Link className="section-head-link" href={leiselsPicksSeeAllHref(picks)}>
              See all <span aria-hidden="true">›</span>
            </Link>
          }
        />
        {picks.length ? (
          <PickStrip>
            {picks.map((set, index) => (
              <HomeSetCard key={set.id} set={set} eager={index < 2} />
            ))}
          </PickStrip>
        ) : (
          <EmptyState
            title="Picks coming soon"
            body="Featured sets will appear here once they are marked as Leisel's picks."
          />
        )}
      </section>

      {mostLoved.length > 0 ? (
        <section className="section">
          <SectionHeading
            title="Most loved"
            action={
              <Link className="section-head-link" href="/lookbook?sort=loved">
                See all <span aria-hidden="true">›</span>
              </Link>
            }
          />
          <PickStrip>
            {mostLoved.map((set, index) => (
              <HomeSetCard key={set.id} set={set} eager={index < 2} />
            ))}
          </PickStrip>
        </section>
      ) : null}

      <section className="section">
        <SectionHeading title="Fresh from the studio" />
        {lookbook.length ? (
          <div className="card-grid">
            {lookbook.slice(0, 6).map((set, index) => (
              <HomeSetCard key={set.id} set={set} eager={index < 6} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="The lookbook is waiting"
            body="Finished sets will land here as soon as photos are uploaded from the studio."
          />
        )}
      </section>
    </>
  )
}
