import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ClientWelcomeActions } from '@/components/ClientWelcomeActions'
import { EmptyState } from '@/components/EmptyState'
import { RoleSettings } from '@/components/RoleSettings'
import { formatDate, formatMoney } from '@/lib/analytics'
import { nailSetTagLabel } from '@/lib/constants'
import { clientInviteStatus } from '@/lib/invite-status'
import { getPayloadClient } from '@/lib/payload'
import { formatPhoneDisplay, visibleEmail } from '@/lib/phone'
import { clientHistoryMetrics, toStudioSetRecord } from '@/lib/studio-sets'
import type { NailSet } from '@/payload-types'

export default async function StudioClientHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const payload = await getPayloadClient()

  let client
  try {
    client = await payload.findByID({
      collection: 'users',
      id,
      overrideAccess: true,
    })
  } catch {
    notFound()
  }
  if (client.role !== 'client') notFound()

  const sets = await payload.find({
    collection: 'nail-sets',
    overrideAccess: true,
    depth: 1,
    limit: 500,
    sort: '-completedAt',
    where: { client: { equals: client.id } },
  })
  const records = sets.docs.map((doc) => toStudioSetRecord(doc as NailSet))
  const metrics = clientHistoryMetrics(records)
  const email = visibleEmail(client.email)
  const phone = formatPhoneDisplay(client.phone)
  const inviteStatus = clientInviteStatus(client)

  return (
    <>
      <p className="kicker">Client history</p>
      <h1 className="page-title">{client.displayName}</h1>
      <p className="lede">
        {[phone || null, email, `SMS ${client.smsOptIn ? 'opted in' : 'off'}`].filter(Boolean).join(' · ')}
      </p>
      <p className="status-badge">{inviteStatus}</p>
      <div className="hero-actions">
        <Link className="btn btn-ghost" href="/studio/clients">
          Back to clients
        </Link>
        <Link className="btn btn-primary" href={`/studio/sets/new?clientId=${client.id}`}>
          Log new visit for {client.displayName}
        </Link>
      </div>

      {inviteStatus === 'Not Invited' ? (
        <section className="panel section">
          <h2>Welcome invite</h2>
          <p className="meta">This client cannot sign in until you enable the account and send the welcome invite.</p>
          <ClientWelcomeActions
            clientId={client.id}
            welcomeSentAt={client.welcomeSentAt}
            accountEnabled={client.accountEnabled}
          />
        </section>
      ) : (
        <section className="section">
          <ClientWelcomeActions
            clientId={client.id}
            welcomeSentAt={client.welcomeSentAt}
            accountEnabled={client.accountEnabled}
          />
        </section>
      )}

      <div className="stat-grid section">
        <div className="panel">
          <p className="meta">Total visits</p>
          <h2>{metrics.totalVisits}</h2>
        </div>
        <div className="panel">
          <p className="meta">Total received</p>
          <h2>{formatMoney(metrics.totalReceivedCents)}</h2>
        </div>
        <div className="panel">
          <p className="meta">Last visit date</p>
          <h2>{metrics.lastVisitAt ? formatDate(metrics.lastVisitAt) : '—'}</h2>
        </div>
      </div>

      <section className="section">
        <h2>Visit & Nail History</h2>
        <div className="timeline">
          {records.map((set) => (
            <article className="timeline-card" key={set.id}>
              {set.photos.length ? (
                <div className="history-thumbs">
                  {set.photos.slice(0, 3).map((photo) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={photo.id} className="history-thumb" src={photo.url} alt={photo.alt} />
                  ))}
                </div>
              ) : null}
              <h3>{set.title}</h3>
              <p className="meta">
                {[formatDate(set.completedAt), set.shape, set.length, set.technique].filter(Boolean).join(' · ')}
              </p>
              <p className="meta">{formatMoney(set.priceCents)}</p>
              {set.notes ? <p>{set.notes}</p> : null}
              {set.paymentNotes ? <p className="meta">{set.paymentNotes}</p> : null}
              <div className="tag-row">
                {set.featuredInLookbook ? <span className="tag">Lookbook</span> : null}
                {set.tags.map((tag) => (
                  <span className="tag" key={tag}>
                    {nailSetTagLabel(tag)}
                  </span>
                ))}
              </div>
              <Link className="btn btn-ghost" href={`/studio/sets/${set.id}`}>
                Edit
              </Link>
            </article>
          ))}
        </div>
        {!records.length ? (
          <EmptyState
            title="No visits yet"
            body={`Log the first finished set for ${client.displayName} to start this history.`}
          />
        ) : null}
      </section>

      <section className="section">
        <RoleSettings
          userId={client.id}
          displayName={client.displayName}
          action="promote"
          redirectTo="/studio/admins"
        />
      </section>
    </>
  )
}
