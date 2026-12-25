'use client'

import { useMemo, useState } from 'react'
import { EmptyState } from './EmptyState'
import { SetTagsEditor } from './SetTagsEditor'
import { StudioSetRow } from './StudioSetRow'
import { formatDate, formatMoney } from '@/lib/analytics'
import {
  filterStudioSets,
  studioSetTriageCounts,
  type StudioSetTriageFilter,
} from '@/lib/merge-sets'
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

export function StudioSetsBrowser({ sets }: { sets: StudioSetRecord[] }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StudioSetTriageFilter>('all')
  const counts = useMemo(() => studioSetTriageCounts(sets), [sets])
  const visible = useMemo(() => {
    const triaged = filterStudioSets(sets, filter)
    const needle = query.trim().toLowerCase()
    if (!needle) return triaged
    return triaged.filter((set) => {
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
  }, [filter, query, sets])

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

  return (
    <div className="stack">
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
        {visible.length} of {sets.length} sets
      </p>
      {visible.length ? (
        <div className="stack">
          {visible.map((set) => (
            <StudioSetRow
              key={set.id}
              id={set.id}
              title={set.title}
              photo={set.photos[0]}
              strip={set.detailStrip}
              sharePath={studioSharePath(set)}
              footer={
                <SetTagsEditor
                  setId={set.id}
                  tags={set.tags}
                  colorTags={set.colorTags}
                  vibeTags={set.vibeTags}
                />
              }
            >
              <>
                <h2>{set.title}</h2>
                <p className="meta">
                  {[set.clientName || 'Unassigned', formatDate(set.completedAt), formatMoney(set.priceCents)]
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
        </div>
      ) : (
        <EmptyState title={empty.title} body={empty.body} />
      )}
    </div>
  )
}
