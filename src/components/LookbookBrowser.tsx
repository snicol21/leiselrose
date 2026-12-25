'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { EmptyState } from './EmptyState'
import { SetCard } from './SetCard'
import './public-ux.css'
import { isNailSetTag, nailSetTagLabel } from '@/lib/constants'
import {
  availableLookbookFilterOptions,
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
  canEdit = false,
}: {
  sets: PublicLookbookSet[]
  colorTags: string[]
  canEdit?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const filters = filtersFromParams(searchParams)
  const visible = useMemo(() => filterLookbookSets(sets, filters), [sets, filters])
  const options = useMemo(
    () => availableLookbookFilterOptions(sets, filters, colorTags),
    [sets, filters, colorTags],
  )
  const active = hasActiveLookbookFilters(filters)
  const setCountLabel = visible.length === 1 ? '1 set' : `${visible.length} sets`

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
          enterKeyHint="search"
          autoComplete="off"
          onChange={(event) => update({ ...filters, q: event.target.value })}
        />
        {options.tags.length ? (
          <div className="tag-scroll" role="list" aria-label="Studio tags">
            {options.tags.map((tag) => {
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
        ) : null}
        <div className="filter-row">
          {options.shapes.length || filters.shape ? (
            <select
              value={filters.shape || ''}
              aria-label="Filter by shape"
              onChange={(event) => update({ ...filters, shape: event.target.value || undefined })}
            >
              <option value="">All shapes</option>
              {options.shapes.map((shape) => (
                <option key={shape} value={shape}>
                  {shape}
                </option>
              ))}
            </select>
          ) : null}
          {options.lengths.length || filters.length ? (
            <select
              value={filters.length || ''}
              aria-label="Filter by length"
              onChange={(event) => update({ ...filters, length: event.target.value || undefined })}
            >
              <option value="">All lengths</option>
              {options.lengths.map((length) => (
                <option key={length} value={length}>
                  {length}
                </option>
              ))}
            </select>
          ) : null}
          {options.techniques.length || filters.technique ? (
            <select
              value={filters.technique || ''}
              aria-label="Filter by technique"
              onChange={(event) => update({ ...filters, technique: event.target.value || undefined })}
            >
              <option value="">All techniques</option>
              {options.techniques.map((technique) => (
                <option key={technique} value={technique}>
                  {technique}
                </option>
              ))}
            </select>
          ) : null}
          {options.colorTags.length || (filters.tag && !isNailSetTag(filters.tag)) ? (
            <select
              value={filters.tag && !isNailSetTag(filters.tag) ? filters.tag : ''}
              aria-label="Filter by color or vibe"
              onChange={(event) => update({ ...filters, tag: event.target.value || undefined })}
            >
              <option value="">All colors & vibes</option>
              {options.colorTags.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          ) : null}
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

      {sets.length ? <p className="lookbook-count">{setCountLabel}</p> : null}

      {visible.length ? (
        <div className="card-grid lookbook-grid">
          {visible.map((set) => (
            <SetCard
              key={set.id}
              set={set}
              href={`/lookbook/${set.id}`}
              editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
              sharePath={`/sets/${set.id}`}
            />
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
          action={
            sets.length ? (
              <button className="btn btn-primary" type="button" onClick={() => update({})}>
                Clear filters
              </button>
            ) : (
              <Link className="btn btn-ghost" href="/">
                Back to home
              </Link>
            )
          }
        />
      )}
    </>
  )
}
