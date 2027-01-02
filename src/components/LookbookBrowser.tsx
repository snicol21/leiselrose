'use client'

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ColorSwatch } from './ColorSwatch'
import { ChipSwoosh } from './ChipSwoosh'
import { EmptyState } from './EmptyState'
import { DelayedLoading } from './DelayedLoading'
import { LookbookBrowserSkeleton } from './RouteSkeletons'
import { FetchErrorState } from './Skeleton'
import { SearchField } from './SearchField'
import { SetCard } from './SetCard'
import { usePersistedListVisibleCount } from './usePersistedListVisibleCount'
import { useUrlSearchInput } from './useUrlSearchInput'
import './public-ux.css'
import { listVisibleCountStorageKey } from '@/lib/list-visible-count'
import { restoreRouteScroll } from '@/lib/route-scroll'
import { resolveListViewState } from '@/lib/list-view-state'
import { formatTagDisplayLabel, nailSetTagLabel, nailTechniqueLabel } from '@/lib/constants'
import { groupColorTags, hasFreeformTag, toggleFreeformTag } from '@/lib/set-tags'
import {
  availableLookbookFilterOptions,
  filterLookbookSets,
  hasActiveLookbookFilters,
  isLookbookMostLoved,
  isLookbookPickActive,
  lookbookFilterPills,
  lookbookFiltersFromSearchParams,
  lookbookPanelFilterCount,
  lookbookSearchParams,
  lookbookSelectedColors,
  rememberLookbookQuery,
  withLookbookColors,
  withoutLookbookFilter,
  type LookbookFilters,
} from '@/lib/lookbook-filters'
import {
  LOOKBOOK_PAGE_SIZE,
  lookbookPagedCountLabel,
  lookbookShowMoreLabel,
  lookbookVisibleSlice,
  nextLookbookVisibleCount,
} from '@/lib/lookbook-page'
import { sortMostLoved } from '@/lib/set-reaction-sort'
import { lookbookFilterPanelState } from '@/lib/surface-transition'
import { lookbookSetPath } from '@/lib/motion'
import type { PublicLookbookSet } from '@/lib/privacy'

const FILTER_PANEL_ID = 'lookbook-filter-panel'

export function LookbookBrowser({
  sets,
  colorTags,
  canEdit = false,
  loaded = true,
  error = null,
  initialQuery = '',
}: {
  sets: PublicLookbookSet[]
  colorTags: string[]
  canEdit?: boolean
  loaded?: boolean
  error?: string | null
  initialQuery?: string
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [queryState, setQueryState] = useState({ initialQuery, queryString: initialQuery })
  if (queryState.initialQuery !== initialQuery) {
    setQueryState({ initialQuery, queryString: initialQuery })
  }
  const queryString = queryState.initialQuery === initialQuery ? queryState.queryString : initialQuery
  const filters = lookbookFiltersFromSearchParams(new URLSearchParams(queryString))
  const urlColors = lookbookSelectedColors(filters, sets)
  const [pendingColors, setPendingColors] = useState<string[] | null>(null)
  if (pendingColors && pendingColors.join('\0') === urlColors.join('\0')) {
    setPendingColors(null)
  }
  const selectedColors = pendingColors ?? urlColors
  const urlFilters = pendingColors ? withLookbookColors(filters, pendingColors, sets) : filters
  const urlFiltersRef = useRef(urlFilters)
  const updateRef = useRef<(next: LookbookFilters, colors?: string[] | null) => void>(() => {})
  const search = useUrlSearchInput(filters.q || '', (trimmed) => {
    updateRef.current({ ...urlFiltersRef.current, q: trimmed || undefined })
  })
  const viewFilters = useMemo(
    () => ({ ...urlFilters, q: search.value.trim() || undefined }),
    [urlFilters, search.value],
  )
  const visible = useMemo(() => {
    const filtered = filterLookbookSets(sets, viewFilters)
    return isLookbookMostLoved(viewFilters) ? sortMostLoved(filtered) : filtered
  }, [sets, viewFilters])
  const mostLoved = isLookbookMostLoved(viewFilters)
  const options = useMemo(
    () => availableLookbookFilterOptions(sets, viewFilters, colorTags),
    [sets, viewFilters, colorTags],
  )
  const active = hasActiveLookbookFilters(viewFilters)
  const panelCount = lookbookPanelFilterCount(viewFilters) + selectedColors.length
  const pills = lookbookFilterPills(viewFilters)
  const view = resolveListViewState({ loaded, error, count: visible.length })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterToggleRef = useRef<HTMLButtonElement>(null)
  const filterPanelRef = useRef<HTMLDivElement>(null)
  const newestSortRef = useRef<HTMLButtonElement>(null)
  const lovedSortRef = useRef<HTMLButtonElement>(null)
  const colorGroups = useMemo(() => groupColorTags(options.colorTags), [options.colorTags])
  const pickActive = isLookbookPickActive(viewFilters)
  const selectedTag = viewFilters.tag?.toLowerCase()
  const selectedVibe = selectedTag
    ? options.vibeTags.find((tag) => tag.toLowerCase() === selectedTag)
    : undefined
  const searchValue = search.value
  const panelState = lookbookFilterPanelState(filtersOpen)

  const lookbookQuery = lookbookSearchParams(urlFilters)
  const storageKey = listVisibleCountStorageKey(pathname, lookbookQuery)
  const { visibleCount, expandVisibleCount } = usePersistedListVisibleCount(
    storageKey,
    LOOKBOOK_PAGE_SIZE,
    visible.length,
  )
  const shownSets = lookbookVisibleSlice(visible, visibleCount)
  const remaining = Math.max(0, visible.length - shownSets.length)
  const setCountLabel = lookbookPagedCountLabel(shownSets.length, visible.length, sets.length, active)

  useLayoutEffect(() => {
    const restoreIfNeeded = () => {
      const top = Number(document.documentElement.dataset.scrollRestore || 0)
      if (top > 0) restoreRouteScroll(top)
      document.documentElement.dataset.scrollReady = '1'
    }
    restoreIfNeeded()
    window.addEventListener('popstate', restoreIfNeeded)
    return () => {
      window.removeEventListener('popstate', restoreIfNeeded)
      delete document.documentElement.dataset.scrollReady
    }
  }, [])

  useEffect(() => {
    urlFiltersRef.current = urlFilters
  }, [urlFilters])

  useEffect(() => {
    rememberLookbookQuery(window.sessionStorage, lookbookQuery)
  }, [lookbookQuery])

  useEffect(() => {
    if (filtersOpen) return
    const active = document.activeElement
    if (active instanceof HTMLElement && filterPanelRef.current?.contains(active)) {
      filterToggleRef.current?.focus()
    }
  }, [filtersOpen])

  function update(next: LookbookFilters, colors = pendingColors) {
    const merged = colors ? withLookbookColors(next, colors, sets) : next
    const query = lookbookSearchParams(merged)
    rememberLookbookQuery(window.sessionStorage, query)
    setQueryState({ initialQuery, queryString: query.startsWith('?') ? query.slice(1) : '' })
    router.replace(`${pathname}${query}`, { scroll: false })
  }

  useEffect(() => {
    updateRef.current = update
  })

  function updateColors(nextColors: string[]) {
    setPendingColors(nextColors)
    update(viewFilters, nextColors)
  }

  function selectSort(nextLoved: boolean) {
    update({ ...viewFilters, sort: nextLoved ? 'loved' : undefined })
  }

  function onSortKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'End') {
      event.preventDefault()
      selectSort(true)
      lovedSortRef.current?.focus()
      return
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'Home') {
      event.preventDefault()
      selectSort(false)
      newestSortRef.current?.focus()
    }
  }

  if (view === 'loading') {
    return (
      <DelayedLoading active>
        <LookbookBrowserSkeleton />
      </DelayedLoading>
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
    <div className="lookbook-browser">
      <div className="lookbook-toolbar">
        <SearchField
          id="lookbook-search"
          label="Search sets"
          placeholder="Search almond, chrome, cherry..."
          value={searchValue}
          inputClassName="lookbook-search"
          onChange={(event) => search.onChange(event.target.value)}
          trailing={
            searchValue ? (
              <button
                className="lookbook-search-clear"
                type="button"
                aria-label="Clear search"
                onClick={() => search.replaceValue('')}
              >
                ×
              </button>
            ) : null
          }
        />
        <div className="lookbook-controls">
          <button
            ref={filterToggleRef}
            className={`lookbook-filters-toggle${filtersOpen ? ' is-open' : ''}${panelCount ? ' is-active' : ''}`}
            type="button"
            aria-expanded={panelState.expanded}
            aria-controls={FILTER_PANEL_ID}
            aria-label={panelCount ? `Filters, ${panelCount} active` : 'Filters'}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            <svg
              className="lookbook-filters-icon"
              viewBox="0 0 16 16"
              width="16"
              height="16"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M2 4h12M4 8h8M6 12h4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            Filters
            {panelCount ? (
              <span className="lookbook-filters-badge" aria-hidden="true">
                {panelCount}
              </span>
            ) : null}
          </button>
          {sets.length ? (
            <div
              className="lookbook-sort"
              role="radiogroup"
              aria-label="Sort sets"
              tabIndex={-1}
              onKeyDown={onSortKeyDown}
            >
              <button
                ref={newestSortRef}
                className={`lookbook-sort-option${!mostLoved ? ' is-active' : ''}`}
                type="button"
                role="radio"
                aria-checked={!mostLoved}
                tabIndex={!mostLoved ? 0 : -1}
                onClick={() => selectSort(false)}
              >
                Newest
              </button>
              <button
                ref={lovedSortRef}
                className={`lookbook-sort-option${mostLoved ? ' is-active' : ''}`}
                type="button"
                role="radio"
                aria-checked={mostLoved}
                tabIndex={mostLoved ? 0 : -1}
                onClick={() => selectSort(true)}
              >
                Most loved
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {sets.length ? <p className="lookbook-count">{setCountLabel}</p> : null}

      {pills.length || selectedColors.length ? (
        <div className="lookbook-active-filters" role="list" aria-label="Active filters">
          {selectedColors.map((color) => (
            <button
              key={`color-${color}`}
              className="lookbook-filter-pill"
              type="button"
              role="listitem"
              aria-label={`Remove ${formatTagDisplayLabel(color)} color filter`}
              onClick={() =>
                updateColors(selectedColors.filter((item) => item.toLowerCase() !== color.toLowerCase()))
              }
            >
              <ColorSwatch tag={color} />
              <span>{formatTagDisplayLabel(color)}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
          {pills.map((pill) => (
            <button
              key={pill.key}
              className="lookbook-filter-pill"
              type="button"
              role="listitem"
              aria-label={`Remove ${pill.label} filter`}
              onClick={() => {
                if (pill.key === 'q') {
                  search.replaceValue('')
                  return
                }
                update(withoutLookbookFilter(viewFilters, pill.key))
              }}
            >
              <span>{pill.label}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
          <button
            className="lookbook-clear-all"
            type="button"
            onClick={() => {
              setPendingColors(null)
              search.replaceValue('')
              update({}, null)
            }}
          >
            Clear all
          </button>
        </div>
      ) : null}

      <div
        ref={filterPanelRef}
        id={FILTER_PANEL_ID}
        className={`lookbook-filter-panel${filtersOpen ? ' is-open' : ''}`}
        aria-hidden={panelState.hidden}
        inert={panelState.inert}
      >
        <div className="surface-expand-inner lookbook-filter-panel-inner">
        <div className="lookbook-filter-panel-body">
        {options.colorTags.length || selectedColors.length ? (
          <section className="lookbook-filter-colors" aria-label="Colors">
            <p className="lookbook-filter-section-label">Colors</p>
            {colorGroups.map((group) => (
              <div key={group.label} className="tag-picker-group">
                <h3>{group.label}</h3>
                <div className="tag-picker" role="group" aria-label={`${group.label} colors`}>
                  {group.options.map((tag) => {
                    const selected = hasFreeformTag(selectedColors, tag)
                    return (
                      <button
                        key={tag}
                        className={`chip tag-choice color-choice${selected ? ' is-active' : ''}`}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => updateColors(toggleFreeformTag(selectedColors, tag))}
                      >
                        <ColorSwatch tag={tag} />
                        {selected ? (
                          <span className="tag-choice-check" aria-hidden="true">
                            ✓
                          </span>
                        ) : null}
                        {formatTagDisplayLabel(tag)}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </section>
        ) : null}
        {options.tags.length ? (
          <div className="chip-row lookbook-tags" role="group" aria-label="Studio tags">
            {options.tags.map((tag) => {
              const selected = Boolean(selectedTag) && selectedTag === tag.toLowerCase()
              return (
                <button
                  key={tag}
                  className={`chip${selected ? ' is-active' : ''}`}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update({ ...viewFilters, tag: selected ? undefined : tag })}
                >
                  {nailSetTagLabel(tag)}
                  <ChipSwoosh active={selected} redrawKey={`${tag}-${selected ? 'on' : 'off'}`} />
                </button>
              )
            })}
          </div>
        ) : null}
        <div className="chip-row">
          <button
            className={`chip${pickActive ? ' is-active' : ''}`}
            type="button"
            aria-pressed={pickActive}
            onClick={() => update({ ...viewFilters, pick: pickActive ? undefined : '1' })}
          >
            Leisel&apos;s pick
            <ChipSwoosh active={pickActive} redrawKey={`pick-${pickActive ? 'on' : 'off'}`} />
          </button>
        </div>
        <div className="filter-row lookbook-filter-selects">
          {options.shapes.length || viewFilters.shape ? (
            <div className="field">
              <label htmlFor="lookbook-shape">Shape</label>
              <select
                id="lookbook-shape"
                value={viewFilters.shape || ''}
                onChange={(event) => update({ ...viewFilters, shape: event.target.value || undefined })}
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
          {options.lengths.length || viewFilters.length ? (
            <div className="field">
              <label htmlFor="lookbook-length">Length</label>
              <select
                id="lookbook-length"
                value={viewFilters.length || ''}
                onChange={(event) => update({ ...viewFilters, length: event.target.value || undefined })}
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
          {options.techniques.length || viewFilters.technique ? (
            <div className="field">
              <label htmlFor="lookbook-technique">Technique</label>
              <select
                id="lookbook-technique"
                value={viewFilters.technique || ''}
                onChange={(event) => update({ ...viewFilters, technique: event.target.value || undefined })}
              >
                <option value="">All techniques</option>
                {options.techniques.map((technique) => (
                  <option key={technique} value={technique}>
                    {nailTechniqueLabel(technique)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {options.vibeTags.length || selectedVibe ? (
            <div className="field">
              <label htmlFor="lookbook-vibe">Vibe</label>
              <select
                id="lookbook-vibe"
                value={selectedVibe || ''}
                onChange={(event) => update({ ...viewFilters, tag: event.target.value || undefined })}
              >
                <option value="">All vibes</option>
                {options.vibeTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {formatTagDisplayLabel(tag)}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
        <div className="lookbook-filter-actions">
          {active ? (
            <button
              className="lookbook-clear-all"
              type="button"
              onClick={() => {
                setPendingColors(null)
                search.replaceValue('')
                update({}, null)
              }}
            >
              Clear all
            </button>
          ) : (
            <span />
          )}
          <button className="lookbook-filters-done" type="button" onClick={() => setFiltersOpen(false)}>
            Done
          </button>
        </div>
        </div>
        </div>
      </div>

      {view === 'ready' ? (
        <>
          <div className="card-grid lookbook-grid">
            {shownSets.map((set, index) => (
              <SetCard
                key={set.id}
                set={set}
                href={lookbookSetPath(set.id, lookbookQuery.startsWith('?') ? lookbookQuery.slice(1) : lookbookQuery)}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
                headingLevel={2}
                eager={index < 6}
                lcpPoster={index === 0}
              />
            ))}
          </div>
          {remaining ? (
            <button
              className="btn btn-ghost lookbook-more"
              type="button"
              onClick={() => expandVisibleCount(nextLookbookVisibleCount(visibleCount, visible.length))}
            >
              {lookbookShowMoreLabel(remaining)}
            </button>
          ) : null}
        </>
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
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => {
                  setPendingColors(null)
                  search.replaceValue('')
                  update({}, null)
                }}
              >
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
    </div>
  )
}
