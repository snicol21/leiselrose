'use client'

import { useMemo, useState } from 'react'
import { StudioActivityList } from '@/components/StudioActivityList'
import { useToast } from '@/components/ToastProvider'
import {
  markStudioActivityAllLocally,
  markStudioActivityItemLocally,
  postStudioActivitySeen,
} from '@/lib/studio-activity-client'
import {
  STUDIO_ACTIVITY_FILTERS,
  type StudioActivityFilter,
  type StudioActivityPage,
} from '@/lib/studio-activity-feed'

const FILTER_LABELS: Record<StudioActivityFilter, string> = {
  all: 'All',
  clients: 'Clients',
  appointments: 'Appointments',
  invites: 'Invites',
}

export function StudioActivityBrowser({ initial }: { initial: StudioActivityPage }) {
  const { showToast } = useToast()
  const [filter, setFilter] = useState<StudioActivityFilter>('all')
  const [feed, setFeed] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [marking, setMarking] = useState(false)

  const loadedLabel = useMemo(() => {
    if (!feed.total) return 'No activity yet'
    return `Showing ${feed.items.length} of ${feed.total}`
  }, [feed.items.length, feed.total])

  async function loadPage(nextFilter: StudioActivityFilter, page: number, append: boolean) {
    setLoading(true)
    if (!append) {
      setLoaded(false)
      setLoadError('')
    }
    try {
      const params = new URLSearchParams({
        filter: nextFilter,
        page: String(page),
        limit: String(initial.limit || 20),
      })
      const response = await fetch(`/api/studio/activity?${params.toString()}`)
      const body = (await response.json().catch(() => ({}))) as StudioActivityPage & { error?: string }
      if (!response.ok || !Array.isArray(body.items)) {
        const message = body.error || 'Could not load activity. Try again.'
        if (!append) setLoadError(message)
        showToast(message)
        return
      }
      setFeed((current) =>
        append
          ? {
              ...body,
              items: [...current.items, ...body.items],
            }
          : body,
      )
      setLoadError('')
    } catch {
      const message = 'Could not load activity. Try again.'
      if (!append) setLoadError(message)
      showToast(message)
    } finally {
      setLoading(false)
      setLoaded(true)
    }
  }

  async function changeFilter(nextFilter: StudioActivityFilter) {
    if (nextFilter === filter || loading) return
    setFilter(nextFilter)
    await loadPage(nextFilter, 1, false)
  }

  async function loadMore() {
    if (!feed.hasMore || loading) return
    await loadPage(filter, feed.page + 1, true)
  }

  function markItemRead(itemId: string) {
    setFeed(markStudioActivityItemLocally(feed, itemId))
    void postStudioActivitySeen(itemId)
  }

  async function markAllRead() {
    if (marking || feed.unreadCount < 1) return
    setMarking(true)
    try {
      const body = await postStudioActivitySeen()
      if (!body.ok || !body.lastActivitySeenAt) {
        showToast(body.error || 'Could not mark activity read. Try again.')
        return
      }
      setFeed(markStudioActivityAllLocally(feed, body.lastActivitySeenAt as string))
      showToast('All activity marked read.')
    } catch {
      showToast('Could not mark activity read. Try again.')
    } finally {
      setMarking(false)
    }
  }

  return (
    <div className="stack studio-activity-page">
      <div className="activity-card-head">
        <div>
          <div className="activity-title-row">
            <h1 className="page-title">Studio Activity</h1>
            {feed.unreadCount > 0 ? (
              <span className="status-badge activity-unread-pill">{feed.unreadCount} new</span>
            ) : null}
          </div>
          <p className="lede">Invites, first sign-ins, reminder texts, appointments, and saved sets.</p>
        </div>
        {feed.unreadCount > 0 ? (
          <button className="btn btn-ghost" type="button" onClick={markAllRead} disabled={marking}>
            {marking ? 'Saving...' : 'Mark all read'}
          </button>
        ) : null}
      </div>

      <div className="activity-filters" role="tablist" aria-label="Activity filters">
        {STUDIO_ACTIVITY_FILTERS.map((value) => (
          <button
            key={value}
            className={`chip${filter === value ? ' is-active' : ''}`}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => changeFilter(value)}
          >
            {FILTER_LABELS[value]}
          </button>
        ))}
      </div>

      <section className="panel stack">
        <p className="meta">{loaded ? loadedLabel : 'Loading activity'}</p>
        <StudioActivityList
          items={feed.items}
          loaded={loaded}
          error={loadError || null}
          onUnreadOpen={markItemRead}
        />
        {feed.hasMore ? (
          <button className="btn btn-primary activity-load-more" type="button" onClick={loadMore} disabled={loading}>
            {loading ? 'Loading...' : 'Load more'}
          </button>
        ) : null}
      </section>
    </div>
  )
}
