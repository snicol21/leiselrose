'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FiltersPanel, FiltersToggle } from './FiltersExpander'
import { StudioSmsSearch } from './StudioSmsSearch'
import { studioSmsPanelFilterCount, type StudioSmsLogQuery } from '@/lib/studio-sms-log'
import './public-ux.css'

const FILTER_PANEL_ID = 'sms-filter-panel'

export function StudioSmsToolbar({
  query,
  children,
}: {
  query: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'>
  children: ReactNode
}) {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filterToggleRef = useRef<HTMLButtonElement>(null)
  const filterPanelRef = useRef<HTMLDivElement>(null)
  const panelCount = studioSmsPanelFilterCount(query)

  useEffect(() => {
    if (filtersOpen) return
    const active = document.activeElement
    if (active instanceof HTMLElement && filterPanelRef.current?.contains(active)) {
      filterToggleRef.current?.focus()
    }
  }, [filtersOpen])

  return (
    <div className="studio-sms-browser">
      <div className="studio-sms-toolbar">
        <StudioSmsSearch query={query} />
        <FiltersToggle
          buttonRef={filterToggleRef}
          open={filtersOpen}
          count={panelCount}
          panelId={FILTER_PANEL_ID}
          onToggle={() => setFiltersOpen((open) => !open)}
        />
      </div>
      <FiltersPanel panelRef={filterPanelRef} panelId={FILTER_PANEL_ID} open={filtersOpen}>
        {children}
        <div className="lookbook-filter-actions">
          <span />
          <button className="lookbook-filters-done" type="button" onClick={() => setFiltersOpen(false)}>
            Done
          </button>
        </div>
      </FiltersPanel>
    </div>
  )
}
