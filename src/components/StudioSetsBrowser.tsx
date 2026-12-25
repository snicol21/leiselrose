'use client'

import { useMemo, useState } from 'react'
import { EmptyState } from './EmptyState'
import { StudioSetRow } from './StudioSetRow'
import { formatDate, formatMoney } from '@/lib/analytics'
import { nailSetTagLabel } from '@/lib/constants'
import type { StudioSetRecord } from '@/lib/studio-sets'

function studioSharePath(set: StudioSetRecord) {
  if (set.featuredInLookbook) return `/sets/${set.id}`
  if (set.receiptShareToken) return `/sets/${set.id}?share=${set.receiptShareToken}`
  return `/sets/${set.id}`
}

export function StudioSetsBrowser({ sets }: { sets: StudioSetRecord[] }) {
  const [query, setQuery] = useState('')
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return sets
    return sets.filter((set) => {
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
  }, [query, sets])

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
            >
              <div className="stack">
                <h2>{set.title}</h2>
                <p className="meta">
                  {[set.clientName || 'Unassigned', formatDate(set.completedAt), formatMoney(set.priceCents)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <p className="meta">
                  {[set.shape, set.length, set.technique].filter(Boolean).join(' · ') || 'Details coming soon'}
                </p>
                <div className="tag-row">
                  {set.featuredInLookbook ? <span className="tag is-highlight">Lookbook</span> : null}
                  {set.tags.slice(0, 4).map((tag) => (
                    <span className="tag" key={tag}>
                      {nailSetTagLabel(tag)}
                    </span>
                  ))}
                </div>
              </div>
            </StudioSetRow>
          ))}
        </div>
      ) : (
        <EmptyState
          title={sets.length ? 'No sets match that search' : 'No sets yet'}
          body={
            sets.length
              ? 'Try a title, client name, tag, or shape.'
              : 'Log a finished set to start the studio history.'
          }
        />
      )}
    </div>
  )
}
