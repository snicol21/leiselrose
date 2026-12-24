import Link from 'next/link'
import { SetCard } from '@/components/SetCard'
import { RoseMark } from '@/components/Logo'
import { getLeiselsPicks, getPublicLookbook } from '@/lib/queries'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const [picks, lookbook] = await Promise.all([getLeiselsPicks(), getPublicLookbook()])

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
        <div className="panel" style={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
          <RoseMark className="logo-mark" />
          <p className="meta" style={{ textAlign: 'center', marginTop: 12 }}>
            A single-line rose for a small studio with a big imagination.
          </p>
        </div>
      </section>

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
              <SetCard key={set.id} set={set} href={`/lookbook/${set.id}`} />
            ))}
          </div>
        ) : (
          <p className="meta">Featured sets will appear here once they are marked as Leisel&apos;s Picks.</p>
        )}
      </section>

      <section className="section">
        <div className="section-head">
          <h2>Fresh from the studio</h2>
        </div>
        <div className="card-grid">
          {lookbook.slice(0, 6).map((set) => (
            <SetCard key={set.id} set={set} href={`/lookbook/${set.id}`} />
          ))}
        </div>
      </section>
    </>
  )
}
