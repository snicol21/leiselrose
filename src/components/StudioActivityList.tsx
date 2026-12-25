import { formatDateTime } from '@/lib/analytics'
import type { StudioActivityFeedItem } from '@/lib/studio-activity-feed'

export function StudioActivityList({ items }: { items: StudioActivityFeedItem[] }) {
  if (!items.length) {
    return (
      <p className="meta">Studio activity will appear here after the first invite, appointment, or saved set.</p>
    )
  }

  return (
    <ol className="activity-list">
      {items.map((item) => (
        <li className={`activity-item${item.unread ? ' is-unread' : ''}`} key={item.id}>
          <span
            className={`activity-unread-dot${item.unread ? ' is-on' : ''}`}
            aria-hidden={item.unread ? undefined : true}
            aria-label={item.unread ? 'Unread' : undefined}
          />
          <div>
            <p>
              <strong>{item.title}</strong>
            </p>
            <p className="meta">
              {item.detail} · {formatDateTime(item.at)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}
