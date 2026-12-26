import { EmptyState } from '@/components/EmptyState'
import { formatStudioDateTime } from '@/lib/analytics'
import { getPayloadClient } from '@/lib/payload'
import { smsKindLabel, smsStatusLabel } from '@/lib/sms-labels'
import { getFullName } from '@/lib/names'
import type { SmsMessage, User } from '@/payload-types'
import '@/app/(frontend)/studio-track-c.css'

function smsClientName(sms: SmsMessage): string {
  const client = typeof sms.client === 'object' && sms.client ? (sms.client as User) : null
  return (client ? getFullName(client) : '') || sms.toPhone
}

export default async function StudioSmsPage() {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'sms-messages',
    overrideAccess: true,
    depth: 1,
    limit: 200,
    sort: '-sentAt',
  })
  const messages = result.docs as SmsMessage[]

  return (
    <>
      <h1 className="page-title">SMS activity log</h1>
      <p className="lede">Every outbound text is logged here for studio admins.</p>
      {messages.length ? (
        <>
          <div className="sms-cards">
            {messages.map((sms) => (
              <article className="sms-card" key={sms.id}>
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
                  <tr key={sms.id}>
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
        </>
      ) : (
        <EmptyState
          title="No texts yet"
          body="Welcome texts, sign-in codes, reminders, and receipts will show up here."
        />
      )}
    </>
  )
}
