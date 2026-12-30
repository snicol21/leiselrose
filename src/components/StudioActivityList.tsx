import Link from 'next/link'
import { formatDateTime } from '@/lib/analytics'
import { studioActivityHref } from '@/lib/studio-activity-links'
import { DelayedLoading } from '@/components/DelayedLoading'
import { ActivityListSkeleton, FetchErrorState, SkeletonScreen } from '@/components/Skeleton'
import { resolveListViewState } from '@/lib/list-view-state'
import type { StudioActivityFeedItem } from '@/lib/studio-activity-feed'
import '@/app/(frontend)/studio-track-c.css'

function ActivityCopy({ item }: { item: StudioActivityFeedItem }) {
  return (
    <div>
      <p>
        <strong>{item.title}</strong>
      </p>
      <p className="meta">{item.detail}</p>
      <p className="meta">Logged {formatDateTime(item.at)}</p>
    </div>
  )
}

export function StudioActivityList({
  items,
  loaded = true,
  error = null,
  onUnreadOpen,
}: {
  items: StudioActivityFeedItem[]
  loaded?: boolean
  error?: string | null
  onUnreadOpen?: (itemId: string) => void
}) {
  const view = resolveListViewState({ loaded, error, count: items.length })

  if (view === 'loading') {
    return (
      <DelayedLoading active>
        <SkeletonScreen label="Loading studio activity">
          <ActivityListSkeleton />
        </SkeletonScreen>
      </DelayedLoading>
    )
  }

  if (view === 'error') {
    return (
      <FetchErrorState
        title="Could not load activity"
        body={error || 'Give it another try in a moment.'}
      />
    )
  }

  if (view === 'empty') {
    return (
      <p className="meta">Studio activity will appear here after the first invite, appointment, or saved set.</p>
    )
  }

  return (
    <ol className="activity-list">
      {items.map((item) => {
        const href = studioActivityHref(item)
        const unreadDot = (
          <span
            className={`activity-unread-dot${item.unread ? ' is-on' : ''}`}
            aria-hidden={item.unread ? undefined : true}
            aria-label={item.unread ? 'Unread' : undefined}
          />
        )
        const markIfUnread = () => {
          if (item.unread) onUnreadOpen?.(item.id)
        }
        return (
          <li className={`activity-item${item.unread ? ' is-unread' : ''}`} key={item.id}>
            {href ? (
              <Link
                className="activity-item-link"
                href={href}
                onClick={markIfUnread}
                onAuxClick={(event) => {
                  if (event.button === 1) markIfUnread()
                }}
              >
                {unreadDot}
                <ActivityCopy item={item} />
                <span className="activity-chevron" aria-hidden="true">
                  ›
                </span>
              </Link>
            ) : (
              <>
                {unreadDot}
                <ActivityCopy item={item} />
              </>
            )}
          </li>
        )
      })}
    </ol>
  )
}
