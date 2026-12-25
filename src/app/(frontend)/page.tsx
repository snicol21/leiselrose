import Link from 'next/link'
import { BloomLogo } from '@/components/BloomLogo'
import { EmptyState } from '@/components/EmptyState'
import { SetCard } from '@/components/SetCard'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'
import { getLeiselsPicks, getPublicLookbook, getSeasonalSpotlight } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [picks, lookbook, seasonal, user] = await Promise.all([
    getLeiselsPicks(),
    getPublicLookbook(),
    getSeasonalSpotlight(),
    getCurrentUser(),
  ])
  const canEdit = isStaff(user)

  return (
    <>
      <section className="hero">
        <div>
          <p className="kicker">Gloss Noir studio</p>
          <h1>Nail art with a soft, glossy edge.</h1>
          <p className="lede">
            Leisel Rose is a creative nail studio for custom Gel-X, builder gel, and hand-painted
            sets. Browse the public lookbook, then visit by invitation.
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" href="/lookbook">
              Explore the lookbook
            </Link>
            <Link className="btn btn-ghost" href="/login">
              Client sign in
            </Link>
          </div>
        </div>
        <div className="panel hero-emblem">
          <BloomLogo />
          <p className="meta" style={{ textAlign: 'center', marginTop: 16 }}>
            A single-line rose for a small studio with a big imagination.
          </p>
        </div>
      </section>

      {seasonal.length ? (
        <section className="section">
          <div className="section-head">
            <h2>Seasonal & Holiday Spotlight</h2>
            <Link className="nav-link" href="/lookbook?tag=holiday">
              See all
            </Link>
          </div>
          <div className="pick-strip">
            {seasonal.map((set) => (
              <SetCard
                key={set.id}
                set={set}
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="section-head">
          <h2>Leisel&apos;s Picks</h2>
          <Link className="nav-link" href="/lookbook">
            See all
          </Link>
        </div>
        {picks.length ? (
          <div className="pick-strip">
            {picks.map((set) => (
              <SetCard
                key={set.id}
                set={set}
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="Picks coming soon"
            body="Featured sets will appear here once they are marked as Leisel's Picks."
          />
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Fresh from the studio</h2>
        </div>
        {lookbook.length ? (
          <div className="card-grid">
            {lookbook.slice(0, 6).map((set) => (
              <SetCard
                key={set.id}
                set={set}
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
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
