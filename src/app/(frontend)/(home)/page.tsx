import Link from 'next/link'
import { BloomLogo } from '@/components/BloomLogo'
import { EmptyState } from '@/components/EmptyState'
import { PickStrip } from '@/components/PickStrip'
import { RoseVineDivider } from '@/components/RoseVineDivider'
import { SetCard } from '@/components/SetCard'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { leiselsPicksSeeAllHref } from '@/lib/lookbook-filters'
import { getHomepageSpotlight, getLeiselsPicks, getPublicLookbook } from '@/lib/queries'
import { getMostLovedSets } from '@/lib/set-reactions'
import '@/components/section-head.css'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [picks, lookbook, spotlight, user] = await Promise.all([
    getLeiselsPicks(),
    getPublicLookbook(),
    getHomepageSpotlight(),
    getCurrentUser(),
  ])
  const canEdit = isStaff(user)
  const mostLoved = getMostLovedSets(lookbook)
  const secondaryCta = !user
    ? { href: '/login', label: 'Client sign in' }
    : canEdit
      ? { href: '/studio', label: 'Open studio' }
      : { href: '/my-nails', label: 'My nails' }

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
            <Link className="btn btn-ghost" href={secondaryCta.href}>
              {secondaryCta.label}
            </Link>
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
          <div className="section-head">
            <h2>{spotlight.settings.spotlightTitle}</h2>
            <Link className="section-head-link" href={spotlight.seeAllHref}>
              See all <span aria-hidden="true">›</span>
            </Link>
          </div>
          <RoseVineDivider />
          <PickStrip>
            {spotlight.sets.map((set, index) => (
              <SetCard
                key={set.id}
                set={set}
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
                eager={index < 2}
              />
            ))}
          </PickStrip>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2>Leisel&apos;s picks</h2>
          <Link className="section-head-link" href={leiselsPicksSeeAllHref(picks)}>
            See all <span aria-hidden="true">›</span>
          </Link>
        </div>
        <RoseVineDivider />
        {picks.length ? (
          <PickStrip>
            {picks.map((set, index) => (
              <SetCard
                key={set.id}
                set={set}
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
                eager={index < 2}
              />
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
          <div className="section-head">
            <h2>Most loved</h2>
            <Link className="section-head-link" href="/lookbook?sort=loved">
              See all <span aria-hidden="true">›</span>
            </Link>
          </div>
          <RoseVineDivider />
          <PickStrip>
            {mostLoved.map((set, index) => (
              <SetCard
                key={set.id}
                set={set}
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
                eager={index < 2}
              />
            ))}
          </PickStrip>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2>Fresh from the studio</h2>
        </div>
        <RoseVineDivider />
        {lookbook.length ? (
          <div className="card-grid">
            {lookbook.slice(0, 6).map((set, index) => (
              <SetCard
                key={set.id}
                set={set}
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
                eager={index < 6}
              />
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
