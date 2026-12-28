import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ActionIcon } from '@/components/ActionIcon'
import { CardPhotoActions } from '@/components/CardPhotoActions'
import { ClientAppointmentHistory } from '@/components/ClientAppointmentHistory'
import { ClientWelcomeActions } from '@/components/ClientWelcomeActions'
import { EmptyState } from '@/components/EmptyState'
import { RoleSettings } from '@/components/RoleSettings'
import { LookbookPhotos } from '@/components/LookbookPhotos'
import { StudioLookbookToggle } from '@/components/StudioLookbookToggle'
import { VenmoQrButton } from '@/components/VenmoQrButton'
import { isStaff } from '@/lib/access'
import { formatDate, formatDateTime, formatDisplayMoney, formatStudioSetMoney } from '@/lib/analytics'
import { toLinkableSetOption, toStudioAppointmentRecord } from '@/lib/appointment-sets'
import { lookbookSetTagLabels } from '@/lib/card-tags'
import { nailTechniqueLabel } from '@/lib/constants'
import { clientInviteStatus, clientInviteStatusLabel } from '@/lib/invite-status'
import { getFullName } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import { formatPhoneDisplay, visibleEmail } from '@/lib/phone'
import { canOpenStudioClientHistory } from '@/lib/studio-clients'
import { clientHistoryMetrics, toStudioSetRecord } from '@/lib/studio-sets'
import type { Appointment, NailSet } from '@/payload-types'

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
  if (!(await canOpenStudioClientHistory(payload, client))) notFound()
  const studioAdminClient = isStaff(client)

  const [sets, allSets, appointments, allAppointments] = await Promise.all([
    payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 1,
      limit: 500,
      sort: '-completedAt',
      where: { client: { equals: client.id } },
    }),
    payload.find({
      collection: 'nail-sets',
      overrideAccess: true,
      depth: 1,
      limit: 1000,
      sort: '-completedAt',
    }),
    payload.find({
      collection: 'appointments',
      overrideAccess: true,
      depth: 2,
      limit: 200,
      sort: '-scheduledFor',
      where: { client: { equals: client.id } },
    }),
    payload.find({
      collection: 'appointments',
      overrideAccess: true,
      depth: 1,
      limit: 200,
      sort: '-scheduledFor',
    }),
  ])
  const records = sets.docs.map((doc) => toStudioSetRecord(doc as NailSet))
  const metrics = clientHistoryMetrics(records)
  const appointmentRows = appointments.docs
    .map((doc) => toStudioAppointmentRecord(doc as Appointment))
    .filter((row): row is NonNullable<typeof row> => row != null)
  const appointmentLabels = new Map(
    allAppointments.docs
      .map((doc) => toStudioAppointmentRecord(doc as Appointment))
      .filter((row): row is NonNullable<typeof row> => row != null)
      .map((row) => [row.id, `${row.clientName} · ${formatDateTime(row.scheduledFor)}`]),
  )
  const linkableSets = allSets.docs.map((doc) => toLinkableSetOption(doc as NailSet, appointmentLabels))
  const email = visibleEmail(client.email)
  const phone = formatPhoneDisplay(client.phone)
  const inviteStatus = clientInviteStatus(client)
  const inviteLabel = clientInviteStatusLabel(client)
  const clientName = getFullName(client)

  return (
    <>
      <p className="kicker">Client history</p>
      <h1 className="page-title">{clientName}</h1>
      <div className="client-contact">
        <p className="meta">{phone || 'No phone'}</p>
        {email ? <p className="meta">{email}</p> : null}
        <p className="meta">SMS {client.smsOptIn ? 'opted in' : 'off'}</p>
      </div>
      <p className="status-badge">{studioAdminClient ? 'Studio admin' : inviteLabel}</p>
      {studioAdminClient ? <p className="status-badge admin-client-badge">Admin</p> : null}
      <div className="hero-actions">
        <Link className="btn btn-primary" href={`/studio/sets/new?clientId=${client.id}`}>
          + Add set
        </Link>
        <Link className="btn btn-ghost" href={`/studio/clients/${client.id}/preview`}>
          <ActionIcon name="preview" />
          Preview as client
        </Link>
      </div>

      {studioAdminClient ? null : inviteStatus === 'Not Invited' ? (
        <section className="panel section">
          <h2>Welcome invite</h2>
          <p className="meta">This client cannot sign in until you enable the account and send the welcome invite.</p>
          <ClientWelcomeActions
            clientId={client.id}
            clientName={clientName}
            phone={client.phone}
            email={client.email}
            welcomeSentAt={client.welcomeSentAt}
            accountEnabled={client.accountEnabled}
          />
        </section>
      ) : (
        <section className="section">
          <ClientWelcomeActions
            clientId={client.id}
            clientName={clientName}
            phone={client.phone}
            email={client.email}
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
          <h2>{formatDisplayMoney(metrics.totalReceivedCents) || 'None'}</h2>
        </div>
        <div className="panel">
          <p className="meta">Last visit date</p>
          <h2>{metrics.lastVisitAt ? formatDate(metrics.lastVisitAt) : 'None'}</h2>
        </div>
      </div>

      <section className="section">
        <h2>Appointments</h2>
        <p className="lede">Open a past visit and link it to an existing nail set.</p>
        <ClientAppointmentHistory appointments={appointmentRows} sets={linkableSets} loaded />
      </section>

      <section className="section">
        <h2>Visit and nail history</h2>
        <div className="timeline">
          {records.map((set) => {
            const money = formatStudioSetMoney(set.priceCents, set.tipCents)
            return (
              <article className="timeline-card" key={set.id}>
              {set.photos.length ? (
                <LookbookPhotos
                  photos={set.photos}
                  layout="thumbs"
                  share={{
                    title: set.title,
                    path: set.featuredInLookbook
                      ? `/sets/${set.id}`
                      : set.receiptShareToken
                        ? `/sets/${set.id}?share=${set.receiptShareToken}`
                        : `/sets/${set.id}`,
                  }}
                  actions={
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
                  }
                />
              ) : (
                <div className="card-media photo-single">
                  <div className="card-photo" />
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
              )}
              <h3>{set.title}</h3>
              <p className="meta">
                {[formatDate(set.completedAt), set.shape, set.length, nailTechniqueLabel(set.technique)].filter(Boolean).join(' · ')}
              </p>
              {money ? <p className="meta">{money}</p> : null}
              <VenmoQrButton title={set.title} amountCents={set.priceCents} />
              {set.notes ? <p>{set.notes}</p> : null}
              <StudioLookbookToggle
                setId={set.id}
                featuredInLookbook={set.featuredInLookbook}
                photoCount={set.photos.length}
              />
              {set.tags.length || set.colorTags.length || set.vibeTags.length ? (
                <div className="tag-row">
                  {lookbookSetTagLabels(set).map((tag, index) => (
                    <span className="tag" key={`${tag}-${index}`}>
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}
              </article>
            )
          })}
        </div>
        {!records.length ? (
          <EmptyState
            title="No visits yet"
            body={`Add the first finished set for ${clientName} to start this history.`}
          />
        ) : null}
      </section>

      {studioAdminClient ? null : (
        <section className="section">
          <RoleSettings
            userId={client.id}
            displayName={clientName}
            action="promote"
            redirectTo="/studio/admins"
          />
        </section>
      )}
    </>
  )
}
