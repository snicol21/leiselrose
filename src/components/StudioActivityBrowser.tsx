'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { StudioActivityList } from '@/components/StudioActivityList'
import { useToast } from '@/components/ToastProvider'
import {
  listLoadedPageStorageKey,
  listPagesToFetch,
  readListLoadedPage,
  rememberListLoadedPage,
  sessionStorageOrNull,
  studioActivityListScope,
} from '@/lib/list-visible-count'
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

function activityStorageKey(filter: StudioActivityFilter) {
  return listLoadedPageStorageKey('/studio/activity', studioActivityListScope(filter))
}

async function fetchStudioActivityPage(
  filter: StudioActivityFilter,
  page: number,
  limit: number,
): Promise<{ page: StudioActivityPage | null; error: string | null }> {
  try {
    const params = new URLSearchParams({
      filter,
      page: String(page),
      limit: String(limit),
    })
    const response = await fetch(`/api/studio/activity?${params.toString()}`)
    const body = (await response.json().catch(() => ({}))) as StudioActivityPage & { error?: string }
    if (!response.ok || !Array.isArray(body.items)) {
      return { page: null, error: body.error || 'Could not load activity. Try again.' }
    }
    return { page: body, error: null }
  } catch {
    return { page: null, error: 'Could not load activity. Try again.' }
  }
}

async function appendStudioActivityPages(
  filter: StudioActivityFilter,
  base: StudioActivityPage,
  targetPage: number,
  limit: number,
): Promise<StudioActivityPage> {
  let next = base
  for (const page of listPagesToFetch(base.page + 1, targetPage)) {
    const result = await fetchStudioActivityPage(filter, page, limit)
    if (!result.page) break
    next = {
      ...result.page,
      items: [...next.items, ...result.page.items],
    }
    if (!result.page.hasMore) break
  }
  return next
}

export function StudioActivityBrowser({ initial }: { initial: StudioActivityPage }) {
  const { showToast } = useToast()
  const [filter, setFilter] = useState<StudioActivityFilter>('all')
  const [feed, setFeed] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [marking, setMarking] = useState(false)
  const restoreGeneration = useRef(0)
  const pageLimit = initial.limit || 20

  const loadedLabel = useMemo(() => {
    if (!feed.total) return 'No activity yet'
    return `Showing ${feed.items.length} of ${feed.total}`
  }, [feed.items.length, feed.total])

  useEffect(() => {
    const generation = ++restoreGeneration.current
    const remembered = readListLoadedPage(sessionStorageOrNull(), activityStorageKey('all'))
    if (remembered <= 1) return
    let cancelled = false
    void Promise.resolve()
      .then(() => {
        if (cancelled || restoreGeneration.current !== generation) return null
        setLoading(true)
        return appendStudioActivityPages('all', initial, remembered, pageLimit)
      })
      .then((next) => {
        if (!next || cancelled || restoreGeneration.current !== generation) return
        setFeed(next)
      })
      .finally(() => {
        if (!cancelled && restoreGeneration.current === generation) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [initial, pageLimit])

  async function loadPage(nextFilter: StudioActivityFilter, page: number, append: boolean) {
    setLoading(true)
    if (!append) {
      setLoaded(false)
      setLoadError('')
    }
    const result = await fetchStudioActivityPage(nextFilter, page, pageLimit)
    if (!result.page) {
      const message = result.error || 'Could not load activity. Try again.'
      if (!append) setLoadError(message)
      showToast(message)
      setLoading(false)
      setLoaded(true)
      return null
    }
    const loadedPage = result.page
    setFeed((current) =>
      append
        ? {
            ...loadedPage,
            items: [...current.items, ...loadedPage.items],
          }
        : loadedPage,
    )
    setLoadError('')
    setLoading(false)
    setLoaded(true)
    return loadedPage
  }

  async function changeFilter(nextFilter: StudioActivityFilter) {
    if (nextFilter === filter || loading) return
    const generation = ++restoreGeneration.current
    setFilter(nextFilter)
    const firstPage = await loadPage(nextFilter, 1, false)
    if (!firstPage || restoreGeneration.current !== generation) return
    const remembered = readListLoadedPage(sessionStorageOrNull(), activityStorageKey(nextFilter))
    if (remembered <= 1) return
    setLoading(true)
    const restored = await appendStudioActivityPages(nextFilter, firstPage, remembered, pageLimit)
    if (restoreGeneration.current !== generation) return
    setFeed(restored)
    setLoading(false)
  }

  async function loadMore() {
    if (!feed.hasMore || loading) return
    const nextPage = feed.page + 1
    const loadedPage = await loadPage(filter, nextPage, true)
    if (!loadedPage) return
    rememberListLoadedPage(sessionStorageOrNull(), activityStorageKey(filter), loadedPage.page)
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
