'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { ColorPickerSheet } from './ColorPickerSheet'
import { ColorSwatch } from './ColorSwatch'
import { DisclosureChevron } from './DisclosureChevron'
import { EmptyState } from './EmptyState'
import { FetchErrorState, LookbookFiltersSkeleton, SetCardGridSkeleton, SkeletonScreen } from './Skeleton'
import { SetCard } from './SetCard'
import './public-ux.css'
import { resolveListViewState } from '@/lib/list-view-state'
import { nailSetTagLabel } from '@/lib/constants'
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
  withoutLookbookColor,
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
import { sortMostLoved } from '@/lib/set-reactions'
import { lookbookFilterPanelState } from '@/lib/surface-transition'
import type { PublicLookbookSet } from '@/lib/privacy'

const FILTER_PANEL_ID = 'lookbook-filter-panel'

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
  const filters = lookbookFiltersFromSearchParams(searchParams)
  const visible = useMemo(() => {
    const filtered = filterLookbookSets(sets, filters)
    return isLookbookMostLoved(filters) ? sortMostLoved(filtered) : filtered
  }, [sets, filters])
  const mostLoved = isLookbookMostLoved(filters)
  const options = useMemo(
    () => availableLookbookFilterOptions(sets, filters, colorTags),
    [sets, filters, colorTags],
  )
  const active = hasActiveLookbookFilters(filters)
  const panelCount = lookbookPanelFilterCount(filters)
  const pills = lookbookFilterPills(filters)
  const view = resolveListViewState({ loaded, error, count: visible.length })
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [colorsOpen, setColorsOpen] = useState(false)
  const [visibleCount, setVisibleCount] = useState(LOOKBOOK_PAGE_SIZE)
  const filterToggleRef = useRef<HTMLButtonElement>(null)
  const colorToggleRef = useRef<HTMLButtonElement>(null)
  const filterPanelRef = useRef<HTMLDivElement>(null)
  const selectedColors = lookbookSelectedColors(filters, sets)
  const pickActive = isLookbookPickActive(filters)
  const searchValue = filters.q || ''
  const panelState = lookbookFilterPanelState(filtersOpen)

  const lookbookQuery = lookbookSearchParams(filters)
  const [seenScope, setSeenScope] = useState(lookbookQuery)
  if (lookbookQuery !== seenScope) {
    setSeenScope(lookbookQuery)
    setVisibleCount(LOOKBOOK_PAGE_SIZE)
  }
  const shownSets = lookbookVisibleSlice(visible, visibleCount)
  const remaining = Math.max(0, visible.length - shownSets.length)
  const setCountLabel = lookbookPagedCountLabel(shownSets.length, visible.length, sets.length, active)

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

  function update(next: LookbookFilters) {
    const query = lookbookSearchParams(next)
    rememberLookbookQuery(window.sessionStorage, query)
    router.replace(`${pathname}${query}`, { scroll: false })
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
    <div className="lookbook-browser">
      <div className="lookbook-toolbar">
        <div className="lookbook-search-wrap">
          <label className="sr-only" htmlFor="lookbook-search">
            Search sets
          </label>
          <input
            id="lookbook-search"
            className="search lookbook-search"
            type="search"
            placeholder="Search almond, chrome, cherry..."
            value={searchValue}
            enterKeyHint="search"
            autoComplete="off"
            onChange={(event) => update({ ...filters, q: event.target.value })}
          />
          {searchValue ? (
            <button
              className="lookbook-search-clear"
              type="button"
              aria-label="Clear search"
              onClick={() => update({ ...filters, q: undefined })}
            >
              ×
            </button>
          ) : null}
        </div>
        <div className="lookbook-toolbar-actions">
          {options.colorTags.length || selectedColors.length ? (
            <button
              ref={colorToggleRef}
              className={`lookbook-colors-toggle${selectedColors.length ? ' is-active' : ''}`}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={colorsOpen}
              onClick={() => setColorsOpen(true)}
            >
              {selectedColors.length ? (
                <span className="lookbook-colors-dots" aria-hidden="true">
                  {selectedColors.slice(0, 3).map((tag) => (
                    <ColorSwatch key={tag} tag={tag} />
                  ))}
                </span>
              ) : null}
              {selectedColors.length ? `Colors (${selectedColors.length})` : 'Colors'}
            </button>
          ) : null}
          <button
            ref={filterToggleRef}
            className={`lookbook-filters-toggle disclosure-toggle${filtersOpen ? ' is-open' : ''}${panelCount ? ' is-active' : ''}`}
            type="button"
            aria-expanded={panelState.expanded}
            aria-controls={FILTER_PANEL_ID}
            onClick={() => setFiltersOpen((open) => !open)}
          >
            {panelCount ? `Filters · ${panelCount}` : 'Filters'}
            <DisclosureChevron className="lookbook-filters-chevron" />
          </button>
        </div>
      </div>

      {sets.length ? (
        <div className="lookbook-sort-row">
          <p className="lookbook-count">{setCountLabel}</p>
          <div className="chip-row lookbook-sort" role="group" aria-label="Sort sets">
            <button
              className={`chip${!mostLoved ? ' is-active' : ''}`}
              type="button"
              aria-pressed={!mostLoved}
              onClick={() => update({ ...filters, sort: undefined })}
            >
              Newest
            </button>
            <button
              className={`chip${mostLoved ? ' is-active' : ''}`}
              type="button"
              aria-pressed={mostLoved}
              onClick={() => update({ ...filters, sort: 'loved' })}
            >
              Most loved
            </button>
          </div>
        </div>
      ) : null}

      {pills.length || selectedColors.length ? (
        <div className="lookbook-active-filters" role="list" aria-label="Active filters">
          {selectedColors.map((color) => (
            <button
              key={`color-${color}`}
              className="lookbook-filter-pill"
              type="button"
              role="listitem"
              aria-label={`Remove ${color} color filter`}
              onClick={() => update(withoutLookbookColor(filters, color, sets))}
            >
              <ColorSwatch tag={color} />
              <span>{color}</span>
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
              onClick={() => update(withoutLookbookFilter(filters, pill.key))}
            >
              <span>{pill.label}</span>
              <span aria-hidden="true">×</span>
            </button>
          ))}
          <button className="lookbook-clear-all" type="button" onClick={() => update({})}>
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
        <div className="chip-row">
          <button
            className={`chip${pickActive ? ' is-active' : ''}`}
            type="button"
            aria-pressed={pickActive}
            onClick={() => update({ ...filters, pick: pickActive ? undefined : '1' })}
          >
            Leisel&apos;s Pick
          </button>
        </div>
        <div className="filter-row lookbook-filter-selects">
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
          {options.vibeTags.length || (filters.tag && options.vibeTags.includes(filters.tag)) ? (
            <div className="field">
              <label htmlFor="lookbook-vibe">Vibe</label>
              <select
                id="lookbook-vibe"
                value={filters.tag && options.vibeTags.includes(filters.tag) ? filters.tag : ''}
                onChange={(event) => update({ ...filters, tag: event.target.value || undefined })}
              >
                <option value="">All vibes</option>
                {options.vibeTags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
        </div>
        <div className="lookbook-filter-actions">
          {active ? (
            <button className="lookbook-clear-all" type="button" onClick={() => update({})}>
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
                href={`/lookbook/${set.id}`}
                editHref={canEdit ? `/studio/sets/${set.id}` : undefined}
                sharePath={`/sets/${set.id}`}
                headingLevel={2}
                eager={index < 4}
              />
            ))}
          </div>
          {remaining ? (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setVisibleCount((count) => nextLookbookVisibleCount(count, visible.length))}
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
      <ColorPickerSheet
        open={colorsOpen}
        selected={selectedColors}
        available={options.colorTags}
        kicker="Lookbook"
        title="Colors"
        onChange={(next) => update(withLookbookColors(filters, next, sets))}
        onClose={() => {
          setColorsOpen(false)
          colorToggleRef.current?.focus()
        }}
      />
    </div>
  )
}
