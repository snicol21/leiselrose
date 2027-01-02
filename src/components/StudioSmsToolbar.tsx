'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FiltersPanel, FiltersToggle } from './FiltersExpander'
import { StudioSmsSearch } from './StudioSmsSearch'
import { studioSmsPanelFilterCount, type StudioSmsLogQuery } from '@/lib/studio-sms-log'
import './public-ux.css'

const FILTER_PANEL_ID = 'sms-filter-panel'
const FILTER_SETTLE_MS = 220

export function StudioSmsToolbar({
  query,
  children,
}: {
  query: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'>
  children: ReactNode
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [panelSettled, setPanelSettled] = useState(false)
  const filterToggleRef = useRef<HTMLButtonElement>(null)
  const filterPanelRef = useRef<HTMLDivElement>(null)
  const settleTimerRef = useRef<number | null>(null)
  const panelCount = studioSmsPanelFilterCount(query)

  useEffect(() => {
    if (filtersOpen) return
    const active = document.activeElement
    if (active instanceof HTMLElement && filterPanelRef.current?.contains(active)) {
      filterToggleRef.current?.focus()
    }
  }, [filtersOpen])

  useEffect(() => {
    return () => {
      if (settleTimerRef.current != null) window.clearTimeout(settleTimerRef.current)
    }
  }, [])

  function clearSettleTimer() {
    if (settleTimerRef.current != null) {
      window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
  }

  function openFilters() {
    clearSettleTimer()
    setFiltersOpen(true)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setPanelSettled(true)
      return
    }
    settleTimerRef.current = window.setTimeout(() => {
      settleTimerRef.current = null
      setPanelSettled(true)
    }, FILTER_SETTLE_MS)
  }

  function closeFilters() {
    clearSettleTimer()
    setPanelSettled(false)
    setFiltersOpen(false)
  }

  return (
    <div className={`studio-sms-browser${panelSettled ? ' is-filters-settled' : ''}`}>
      <div className="studio-sms-toolbar">
        <StudioSmsSearch query={query} />
        <FiltersToggle
          buttonRef={filterToggleRef}
          open={filtersOpen}
          count={panelCount}
          panelId={FILTER_PANEL_ID}
          onToggle={() => (filtersOpen ? closeFilters() : openFilters())}
        />
      </div>
      <FiltersPanel panelRef={filterPanelRef} panelId={FILTER_PANEL_ID} open={filtersOpen}>
        {children}
        <div className="lookbook-filter-actions">
          <button className="lookbook-filters-done" type="button" onClick={closeFilters}>
            Done
          </button>
        </div>
      </FiltersPanel>
    </div>
  )
}
