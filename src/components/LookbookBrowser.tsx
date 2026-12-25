'use client'

import { useMemo } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { EmptyState } from './EmptyState'
import { SetCard } from './SetCard'
import {
  LENGTHS,
  NAIL_SET_TAGS,
  SHAPES,
  TECHNIQUES,
  isNailSetTag,
  nailSetTagLabel,
} from '@/lib/constants'
import {
  filterLookbookSets,
  hasActiveLookbookFilters,
  lookbookSearchParams,
  type LookbookFilters,
} from '@/lib/lookbook-filters'
import type { PublicLookbookSet } from '@/lib/privacy'

function filtersFromParams(params: URLSearchParams): LookbookFilters {
  return {
    q: params.get('q') || undefined,
    shape: params.get('shape') || undefined,
    length: params.get('length') || undefined,
    technique: params.get('technique') || undefined,
    tag: params.get('tag') || undefined,
    pick: params.get('pick') || undefined,
  }
}

export function LookbookBrowser({
  sets,
  colorTags,
}: {
  sets: PublicLookbookSet[]
  colorTags: string[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const filters = filtersFromParams(searchParams)
  const visible = useMemo(() => filterLookbookSets(sets, filters), [sets, filters])
  const active = hasActiveLookbookFilters(filters)

  function update(next: LookbookFilters) {
    router.replace(`${pathname}${lookbookSearchParams(next)}`, { scroll: false })
  }

  return (
    <>
      <div className="filters">
        <input
          className="search"
          type="search"
          placeholder="Search almond, chrome, cherry..."
          value={filters.q || ''}
          aria-label="Search lookbook"
          onChange={(event) => update({ ...filters, q: event.target.value })}
        />
        <div className="tag-scroll" role="list" aria-label="Studio tags">
          {NAIL_SET_TAGS.map((tag) => {
            const selected = filters.tag === tag
            return (
              <button
                key={tag}
                className={`chip${selected ? ' is-active' : ''}`}
                type="button"
                aria-pressed={selected}
                onClick={() => update({ ...filters, tag: selected ? undefined : tag })}
              >
                {nailSetTagLabel(tag)}
              </button>
            )
          })}
        </div>
        <div className="filter-row">
          <select
            value={filters.shape || ''}
            aria-label="Filter by shape"
            onChange={(event) => update({ ...filters, shape: event.target.value || undefined })}
          >
            <option value="">All shapes</option>
            {SHAPES.map((shape) => (
              <option key={shape} value={shape}>
                {shape}
              </option>
            ))}
          </select>
          <select
            value={filters.length || ''}
            aria-label="Filter by length"
            onChange={(event) => update({ ...filters, length: event.target.value || undefined })}
          >
            <option value="">All lengths</option>
            {LENGTHS.map((length) => (
              <option key={length} value={length}>
                {length}
              </option>
            ))}
          </select>
          <select
            value={filters.technique || ''}
            aria-label="Filter by technique"
            onChange={(event) => update({ ...filters, technique: event.target.value || undefined })}
          >
            <option value="">All techniques</option>
            {TECHNIQUES.map((technique) => (
              <option key={technique} value={technique}>
                {technique}
              </option>
            ))}
          </select>
          <select
            value={filters.tag && !isNailSetTag(filters.tag) ? filters.tag : ''}
            aria-label="Filter by color or vibe"
            onChange={(event) => update({ ...filters, tag: event.target.value || undefined })}
          >
            <option value="">All colors & vibes</option>
            {colorTags.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>
        <div className="chip-row">
          <button
            className={`chip${filters.pick === '1' ? ' is-active' : ''}`}
            type="button"
            aria-pressed={filters.pick === '1'}
            onClick={() => update({ ...filters, pick: filters.pick === '1' ? undefined : '1' })}
          >
            Leisel&apos;s Pick
          </button>
          {active ? (
            <button className="chip" type="button" onClick={() => update({})}>
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {visible.length ? (
        <div className="card-grid">
          {visible.map((set) => (
            <SetCard key={set.id} set={set} href={`/lookbook/${set.id}`} />
          ))}
        </div>
      ) : (
        <EmptyState
          title={sets.length ? 'No sets match those filters' : 'Lookbook photos coming soon'}
          body={
            sets.length
              ? 'Try another shape, length, technique, tag, or color.'
              : 'Finished sets will appear here once studio photos are uploaded.'
          }
        />
      )}
    </>
  )
}
