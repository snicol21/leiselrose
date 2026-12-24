import { EmptyState } from '@/components/EmptyState'
import { formatDateTime } from '@/lib/analytics'
import { getPayloadClient } from '@/lib/payload'
import type { SmsMessage, User } from '@/payload-types'

export default async function StudioSmsPage() {
  const payload = await getPayloadClient()
  const result = await payload.find({
    collection: 'sms-messages',
    overrideAccess: true,
    depth: 1,
    limit: 200,
    sort: '-sentAt',
  })

  return (
    <>
      <h1 className="page-title">SMS activity log</h1>
      <p className="lede">Every outbound attempt is logged here for Leisel and Spencer.</p>
      {result.docs.length ? (
        <div className="table-wrap panel">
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
              {result.docs.map((doc) => {
                const sms = doc as SmsMessage
                const client = typeof sms.client === 'object' && sms.client ? (sms.client as User) : null
                return (
                  <tr key={sms.id}>
                    <td>{formatDateTime(sms.sentAt)}</td>
                    <td>{sms.kind}</td>
                    <td>{client?.displayName || sms.toPhone}</td>
                    <td>{sms.status}</td>
                    <td>{sms.body}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No texts yet"
          body="Welcome texts, sign-in codes, reminders, and receipts will show up here."
        />
      )}
    </>
  )
}
