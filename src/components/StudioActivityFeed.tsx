import { formatDateTime } from '@/lib/analytics'
import type { StudioActivityItem } from '@/lib/studio-activity'

export function StudioActivityFeed({ items }: { items: StudioActivityItem[] }) {
  return (
    <section className="panel stack studio-activity">
      <div>
        <p className="kicker">Studio activity</p>
        <h2>Recent Studio Activity</h2>
        <p className="meta">Invites, first sign-ins, reminder texts, appointments, and saved sets.</p>
      </div>
      {items.length ? (
        <ol className="activity-list">
          {items.map((item) => (
            <li className="activity-item" key={item.id}>
              <p>
                <strong>{item.title}</strong>
              </p>
              <p className="meta">
                {item.detail} · {formatDateTime(item.at)}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="meta">Studio activity will appear here after the first invite, appointment, or saved set.</p>
      )}
    </section>
  )
}
