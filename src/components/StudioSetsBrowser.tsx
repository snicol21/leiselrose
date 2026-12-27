'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { EmptyState } from './EmptyState'
import { FetchErrorState, SkeletonScreen, StudioSetListSkeleton } from './Skeleton'
import { StudioSetRow } from './StudioSetRow'
import { formatDate } from '@/lib/analytics'
import { resolveListViewState } from '@/lib/list-view-state'
import { shareImageUrl } from '@/lib/media'
import { sortMostLoved } from '@/lib/set-reactions'
import {
  SETS_PAGE_SIZE,
  nextStudioSetsVisibleCount,
  studioSetsCountLabel,
  studioSetsShowMoreLabel,
  studioSetsVisibleSlice,
} from '@/lib/studio-sets-page'
import {
  filterStudioSets,
  studioSetTriageCounts,
  type StudioSetTriageFilter,
} from '@/lib/studio-set-triage'
import type { StudioSetRecord } from '@/lib/studio-sets'

function studioSharePath(set: StudioSetRecord) {
  if (set.featuredInLookbook) return `/sets/${set.id}`
  if (set.receiptShareToken) return `/sets/${set.id}?share=${set.receiptShareToken}`
  return `/sets/${set.id}`
}

const TRIAGE_FILTERS: Array<{ id: StudioSetTriageFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'needs-photos', label: 'Needs photos' },
]

export function StudioSetsBrowser({
  sets,
  clientId = null,
  initialSort = 'newest',
  loaded = true,
  error = null,
}: {
  sets: StudioSetRecord[]
  clientId?: number | null
  initialSort?: 'newest' | 'loved'
  loaded?: boolean
  error?: string | null
}) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StudioSetTriageFilter>('all')
  const [sort, setSort] = useState<'newest' | 'loved'>(initialSort)
  const [visibleCount, setVisibleCount] = useState(SETS_PAGE_SIZE)
  const scopeKey = `${clientId ?? ''}|${filter}|${sort}|${query}`
  const [seenScope, setSeenScope] = useState(scopeKey)
  if (scopeKey !== seenScope) {
    setSeenScope(scopeKey)
    setVisibleCount(SETS_PAGE_SIZE)
  }
  const scopedSets = useMemo(
    () => (clientId == null ? sets : sets.filter((set) => set.clientId === clientId)),
    [clientId, sets],
  )
  const counts = useMemo(() => studioSetTriageCounts(scopedSets), [scopedSets])
  const visible = useMemo(() => {
    const triaged = filterStudioSets(scopedSets, filter)
    const needle = query.trim().toLowerCase()
    const searched = !needle
      ? triaged
      : triaged.filter((set) => {
          const haystack = [
            set.title,
            set.clientName || 'unassigned',
            set.shape,
            set.length,
            set.technique,
            set.notes,
            ...set.tags,
            ...set.colorTags,
            ...set.vibeTags,
            set.featuredInLookbook ? 'lookbook' : '',
          ]
            .join(' ')
            .toLowerCase()
          return haystack.includes(needle)
        })
    return sort === 'loved' ? sortMostLoved(searched) : searched
  }, [filter, query, scopedSets, sort])

  function pillLabel(id: StudioSetTriageFilter, label: string) {
    if (id === 'unassigned') return `${label} (${counts.unassigned})`
    if (id === 'needs-photos') return `${label} (${counts.needsPhotos})`
    return `${label} (${counts.all})`
  }

  function emptyCopy() {
    if (!sets.length) {
      return {
        title: 'No sets yet',
        body: 'Log a finished set to start the studio history.',
      }
    }
    if (clientId != null && !scopedSets.length) {
      return {
        title: 'No sets for this client',
        body: 'Log a finished set for this client, or clear the client filter.',
      }
    }
    if (filter === 'unassigned') {
      return {
        title: 'No unassigned sets match',
        body: 'Try All, or search a title, client name, tag, or shape.',
      }
    }
    if (filter === 'needs-photos') {
      return {
        title: 'No photo-less sets match',
        body: 'Try All, or search a title, client name, tag, or shape.',
      }
    }
    return {
      title: 'No sets match that search',
      body: 'Try a title, client name, tag, or shape.',
    }
  }

  const empty = emptyCopy()
  const shownSets = studioSetsVisibleSlice(visible, visibleCount)
  const remaining = Math.max(0, visible.length - shownSets.length)
  const view = resolveListViewState({ loaded, error, count: visible.length })

  const scopedClientName =
    clientId == null ? null : scopedSets.find((set) => set.clientName)?.clientName || 'this client'

  if (view === 'loading') {
    return (
      <SkeletonScreen label="Loading sets">
        <StudioSetListSkeleton />
      </SkeletonScreen>
    )
  }

  if (view === 'error') {
    return (
      <FetchErrorState
        title="Could not load sets"
        body={error || 'Give it another try in a moment.'}
      />
    )
  }

  return (
    <div className="stack">
      {clientId != null ? (
        <p className="notice">
          Showing sets for {scopedClientName}.{' '}
          <Link className="client-history-link" href="/studio/sets">
            Show all sets
          </Link>
        </p>
      ) : null}
      <div className="field">
        <label htmlFor="set-search">Search sets</label>
        <input
          id="set-search"
          className="search"
          type="search"
          placeholder="Title, client, tag, shape..."
          value={query}
          enterKeyHint="search"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <div className="chip-row studio-set-sort" role="group" aria-label="Sort sets">
        <button
          className={`chip${sort === 'newest' ? ' is-active' : ''}`}
          type="button"
          aria-pressed={sort === 'newest'}
          onClick={() => setSort('newest')}
        >
          Newest
        </button>
        <button
          className={`chip${sort === 'loved' ? ' is-active' : ''}`}
          type="button"
          aria-pressed={sort === 'loved'}
          onClick={() => setSort('loved')}
        >
          Most loved
        </button>
      </div>
      <div className="studio-set-filters" role="tablist" aria-label="Set filters">
        {TRIAGE_FILTERS.map((item) => {
          const selected = filter === item.id
          return (
            <button
              key={item.id}
              className={`chip${selected ? ' is-active' : ''}`}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setFilter(item.id)}
            >
              {pillLabel(item.id, item.label)}
            </button>
          )
        })}
      </div>
      <p className="meta">
        {studioSetsCountLabel(shownSets.length, visible.length, scopedSets.length)}
      </p>
      {visible.length ? (
        <div className="stack">
          {shownSets.map((set) => (
            <StudioSetRow
              key={set.id}
              id={set.id}
              title={set.title}
              photo={set.photos[0]}
              sharePhotoUrl={shareImageUrl(set.photos)}
              sharePath={studioSharePath(set)}
              priceCents={set.priceCents}
              tipCents={set.tipCents}
              tags={set.tags}
              colorTags={set.colorTags}
              vibeTags={set.vibeTags}
              heartCount={set.heartCount}
              headingLevel={2}
            >
              <>
                <p className="meta">
                  {[set.clientName || 'Unassigned', formatDate(set.completedAt)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <p className="meta">
                  {[set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Details coming soon'}
                </p>
                {set.featuredInLookbook ? (
                  <div className="tag-row">
                    <span className="tag is-highlight">Lookbook</span>
                  </div>
                ) : null}
              </>
            </StudioSetRow>
          ))}
          {remaining ? (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setVisibleCount((count) => nextStudioSetsVisibleCount(count, visible.length))}
            >
              {studioSetsShowMoreLabel(remaining)}
            </button>
          ) : null}
        </div>
      ) : view === 'empty' ? (
        <EmptyState title={empty.title} body={empty.body} />
      ) : null}
    </div>
  )
}
