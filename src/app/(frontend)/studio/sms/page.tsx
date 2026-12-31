import Link from 'next/link'
import { redirect } from 'next/navigation'
import { EmptyState } from '@/components/EmptyState'
import { StudioSmsFilters } from '@/components/StudioSmsFilters'
import { StudioSmsPager } from '@/components/StudioSmsPager'
import { StudioSmsSearch } from '@/components/StudioSmsSearch'
import { formatStudioDateTime } from '@/lib/analytics'
import { getFullName } from '@/lib/names'
import { smsKindLabel, smsStatusLabel } from '@/lib/sms-labels'
import {
  extrasFromSearchParams,
  firstSearchParam,
  needsCanonicalStudioSmsPage,
  studioSmsFilterParams,
  studioSmsHasActiveFilters,
  studioSmsLogHref,
  studioSmsShowingLabel,
} from '@/lib/studio-sms-log'
import { getStudioSmsLogPage } from '@/lib/studio-sms-query'
import type { SmsMessage, User } from '@/payload-types'
import '@/app/(frontend)/studio-track-c.css'
import '@/app/(frontend)/studio-sms.css'

function smsClientName(sms: SmsMessage): string {
  const client = typeof sms.client === 'object' && sms.client ? (sms.client as User) : null
  return (client ? getFullName(client) : '') || sms.toPhone
}

export default async function StudioSmsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const extras = extrasFromSearchParams(params)
  const feed = await getStudioSmsLogPage({
    page: firstSearchParam(params.page),
    kind: firstSearchParam(params.kind),
    status: firstSearchParam(params.status),
    q: firstSearchParam(params.q),
    id: firstSearchParam(params.id),
  })
  const preserved = { ...extras, ...studioSmsFilterParams(feed.query) }
  if (needsCanonicalStudioSmsPage(params.page, feed.page)) {
    redirect(studioSmsLogHref(feed.page, preserved))
  }

  const messages = feed.docs
  const filtered = studioSmsHasActiveFilters(feed.query)

  return (
    <>
      <h1 className="page-title">SMS activity log</h1>
      <p className="lede">Every outbound text is logged here for studio admins.</p>
      <p>
        <Link className="btn btn-ghost" href="/studio/sms/test">
          Send me a test text
        </Link>
      </p>
      <div className="studio-list-toolbar">
        <StudioSmsSearch query={feed.query} />
      </div>
      <StudioSmsFilters query={feed.query} />
      {messages.length ? (
        <>
          <div className="sms-cards">
            {messages.map((sms) => (
              <article className="sms-card" id={`sms-${sms.id}`} key={sms.id}>
                <div className="sms-card-top">
                  <strong>{smsClientName(sms)}</strong>
                  <div className="sms-card-pills">
                    <span className="sms-pill">{smsKindLabel(sms.kind)}</span>
                    <span className={`sms-pill${sms.status === 'failed' ? ' is-failed' : ''}`}>
                      {smsStatusLabel(sms.status)}
                    </span>
                  </div>
                </div>
                <p className="sms-card-time">{formatStudioDateTime(sms.sentAt)}</p>
                <p className="sms-card-body">{sms.body}</p>
              </article>
            ))}
          </div>
          <div className="table-wrap panel sms-table">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Kind</th>
                  <th>Client</th>
                  <th>Status</th>
                  <th>Body</th>
                </tr>
              </thead>
              <tbody>
                {messages.map((sms) => (
                  <tr id={`sms-row-${sms.id}`} key={sms.id}>
                    <td>{formatStudioDateTime(sms.sentAt)}</td>
                    <td>{smsKindLabel(sms.kind)}</td>
                    <td>{smsClientName(sms)}</td>
                    <td>{smsStatusLabel(sms.status)}</td>
                    <td>{sms.body}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {feed.totalPages <= 1 ? (
            <p className="meta sms-log-count">{studioSmsShowingLabel(feed)}</p>
          ) : (
            <StudioSmsPager meta={feed} extras={preserved} />
          )}
        </>
      ) : filtered ? (
        <EmptyState
          title="No matching texts"
          body={
            feed.query.kind
              ? 'Nothing in the SMS log matches this type. Show all texts to see the full log.'
              : 'Nothing in the SMS log matches this view. Go back to page 1 to see the full log.'
          }
          action={
            <Link className="btn btn-primary" href="/studio/sms">
              {feed.query.kind ? 'Show all texts' : 'Back to page 1'}
            </Link>
          }
        />
      ) : (
        <EmptyState
          title="No texts yet"
          body="Welcome texts, sign-in codes, reminders, receipts, and referral alerts will show up here."
        />
      )}
    </>
  )
}
