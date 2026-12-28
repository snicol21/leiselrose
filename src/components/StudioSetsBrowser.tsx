'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { EmptyState } from './EmptyState'
import { FetchErrorState, SkeletonScreen, StudioSetListSkeleton } from './Skeleton'
import { StudioLookbookToggle } from './StudioLookbookToggle'
import { StudioSetRow } from './StudioSetRow'
import styles from './StudioSetsBrowser.module.css'
import { usePersistedListVisibleCount } from './usePersistedListVisibleCount'
import { formatDate } from '@/lib/analytics'
import { listVisibleCountStorageKey, studioSetsListScope } from '@/lib/list-visible-count'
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
  resolveStudioSetTriageFilter,
  studioSetCleanupChips,
  studioSetTriageCounts,
  toggleStudioSetTriageFilter,
  type StudioSetTriageFilter,
} from '@/lib/studio-set-triage'
import type { StudioSetRecord } from '@/lib/studio-sets'

function studioSharePath(set: StudioSetRecord) {
  if (set.featuredInLookbook) return `/sets/${set.id}`
  if (set.receiptShareToken) return `/sets/${set.id}?share=${set.receiptShareToken}`
  return `/sets/${set.id}`
}

function SearchIcon() {
  return (
    <svg className={styles.searchIcon} viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
      <circle cx="11" cy="11" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 16.2 20 20.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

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
  const [localSets, setLocalSets] = useState(sets)
  const [sourceSets, setSourceSets] = useState(sets)
  if (sets !== sourceSets) {
    setSourceSets(sets)
    setLocalSets(sets)
  }
  const scopedSets = useMemo(
    () => (clientId == null ? localSets : localSets.filter((set) => set.clientId === clientId)),
    [clientId, localSets],
  )
  const counts = useMemo(() => studioSetTriageCounts(scopedSets), [scopedSets])
  const activeFilter = resolveStudioSetTriageFilter(filter, counts)
  if (activeFilter !== filter) {
    setFilter(activeFilter)
  }
  const cleanupChips = studioSetCleanupChips(activeFilter, counts)
  const visible = useMemo(() => {
    const triaged = filterStudioSets(scopedSets, activeFilter)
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
  }, [activeFilter, query, scopedSets, sort])
  const storageKey = listVisibleCountStorageKey(
    '/studio/sets',
    studioSetsListScope({ clientId, filter: activeFilter, sort, query }),
  )
  const { visibleCount, expandVisibleCount } = usePersistedListVisibleCount(
    storageKey,
    SETS_PAGE_SIZE,
    visible.length,
  )

  function emptyCopy() {
    if (!localSets.length) {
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
    if (activeFilter === 'unassigned') {
      return {
        title: 'No unassigned sets match',
        body: 'Try All, or search a title, client name, tag, or shape.',
      }
    }
    if (activeFilter === 'needs-photos') {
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
  const logSetHref = clientId == null ? '/studio/sets/new' : `/studio/sets/new?clientId=${clientId}`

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
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <label className="sr-only" htmlFor="set-search">
            Search sets
          </label>
          <SearchIcon />
          <input
            id="set-search"
            className={`search ${styles.searchInput}`}
            type="search"
            placeholder="Search title, client, tag, shape..."
            aria-label="Search sets"
            value={query}
            enterKeyHint="search"
            autoComplete="off"
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <Link className={`btn btn-primary ${styles.logSet}`} href={logSetHref}>
          Log set
        </Link>
      </div>
      <div className={styles.header}>
        <div className={styles.metaRow}>
          <p className={styles.count}>
            {studioSetsCountLabel(shownSets.length, visible.length, scopedSets.length)}
          </p>
          <div className={styles.sort} role="group" aria-label="Sort sets">
            <button
              className={`${styles.sortBtn}${sort === 'newest' ? ` ${styles.sortBtnActive}` : ''}`}
              type="button"
              aria-pressed={sort === 'newest'}
              onClick={() => setSort('newest')}
            >
              Newest
            </button>
            <button
              className={`${styles.sortBtn}${sort === 'loved' ? ` ${styles.sortBtnActive}` : ''}`}
              type="button"
              aria-pressed={sort === 'loved'}
              onClick={() => setSort('loved')}
            >
              Most loved
            </button>
          </div>
        </div>
        {cleanupChips.length ? (
          <div className={styles.filters} role="tablist" aria-label="Set filters">
            {cleanupChips.map((item) => {
              const selected = activeFilter === item.id
              return (
                <button
                  key={item.id}
                  className={`${styles.filterChip}${selected ? ` ${styles.filterChipActive}` : ''}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setFilter(toggleStudioSetTriageFilter(activeFilter, item.id))}
                >
                  {item.label}
                </button>
              )
            })}
          </div>
        ) : null}
      </div>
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
              lookbookControl={
                <StudioLookbookToggle
                  setId={set.id}
                  featuredInLookbook={set.featuredInLookbook}
                  photoCount={set.photos.length}
                  onChanged={(featuredInLookbook) => {
                    setLocalSets((current) =>
                      current.map((item) => (item.id === set.id ? { ...item, featuredInLookbook } : item)),
                    )
                  }}
                />
              }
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
              </>
            </StudioSetRow>
          ))}
          {remaining ? (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => expandVisibleCount(nextStudioSetsVisibleCount(visibleCount, visible.length))}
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
