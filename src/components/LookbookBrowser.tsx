'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { EmptyState } from './EmptyState'
import { FetchErrorState, LookbookFiltersSkeleton, SetCardGridSkeleton, SkeletonScreen } from './Skeleton'
import { SetCard } from './SetCard'
import './public-ux.css'
import { resolveListViewState } from '@/lib/list-view-state'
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
  loaded = true,
  error = null,
}: {
  sets: PublicLookbookSet[]
  colorTags: string[]
  canEdit?: boolean
  loaded?: boolean
  error?: string | null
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
  const view = resolveListViewState({ loaded, error, count: visible.length })

  function update(next: LookbookFilters) {
    router.replace(`${pathname}${lookbookSearchParams(next)}`, { scroll: false })
  }

  if (view === 'loading') {
    return (
      <SkeletonScreen label="Loading lookbook sets">
        <LookbookFiltersSkeleton />
        <SetCardGridSkeleton />
      </SkeletonScreen>
    )
  }

  if (view === 'error') {
    return (
      <FetchErrorState
        title="Could not load the lookbook"
        body={error || 'Give it another try in a moment.'}
      />
    )
  }

  return (
    <>
      <div className="filters">
        <div className="field">
          <label htmlFor="lookbook-search">Search sets</label>
          <input
            id="lookbook-search"
            className="search"
            type="search"
            placeholder="Search almond, chrome, cherry..."
            value={filters.q || ''}
            enterKeyHint="search"
            autoComplete="off"
            onChange={(event) => update({ ...filters, q: event.target.value })}
          />
        </div>
        {options.tags.length ? (
          <div className="chip-row lookbook-tags" role="group" aria-label="Studio tags">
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
            <div className="field">
              <label htmlFor="lookbook-shape">Shape</label>
              <select
                id="lookbook-shape"
                value={filters.shape || ''}
                onChange={(event) => update({ ...filters, shape: event.target.value || undefined })}
              >
                <option value="">All shapes</option>
                {options.shapes.map((shape) => (
                  <option key={shape} value={shape}>
                    {shape}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {options.lengths.length || filters.length ? (
            <div className="field">
              <label htmlFor="lookbook-length">Length</label>
              <select
                id="lookbook-length"
                value={filters.length || ''}
                onChange={(event) => update({ ...filters, length: event.target.value || undefined })}
              >
                <option value="">All lengths</option>
                {options.lengths.map((length) => (
                  <option key={length} value={length}>
                    {length}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {options.techniques.length || filters.technique ? (
            <div className="field">
              <label htmlFor="lookbook-technique">Technique</label>
              <select
                id="lookbook-technique"
                value={filters.technique || ''}
                onChange={(event) => update({ ...filters, technique: event.target.value || undefined })}
              >
                <option value="">All techniques</option>
                {options.techniques.map((technique) => (
                  <option key={technique} value={technique}>
                    {technique}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {options.colorTags.length || (filters.tag && !isNailSetTag(filters.tag)) ? (
            <div className="field">
              <label htmlFor="lookbook-color">Color or vibe</label>
              <select
                id="lookbook-color"
                value={filters.tag && !isNailSetTag(filters.tag) ? filters.tag : ''}
                onChange={(event) => update({ ...filters, tag: event.target.value || undefined })}
              >
                <option value="">All colors & vibes</option>
                {options.colorTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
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

      {view === 'ready' && sets.length ? <p className="lookbook-count">{setCountLabel}</p> : null}

      {view === 'ready' ? (
        <div className="card-grid lookbook-grid">
          {visible.map((set, index) => (
            <SetCard
              key={set.id}
              set={set}
              href={`/lookbook/${set.id}`}
              editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
              sharePath={`/sets/${set.id}`}
              headingLevel={2}
              eager={index < 4}
            />
          ))}
        </div>
      ) : null}
      {view === 'empty' ? (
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
      ) : null}
    </>
  )
}
