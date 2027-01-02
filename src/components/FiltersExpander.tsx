'use client'

import type { ReactNode, Ref } from 'react'
import { lookbookFilterPanelState } from '@/lib/surface-transition'

export function FiltersToggle({
  buttonRef,
  open,
  count,
  panelId,
  onToggle,
}: {
  buttonRef?: Ref<HTMLButtonElement>
  open: boolean
  count: number
  panelId: string
  onToggle: () => void
}) {
  const panelState = lookbookFilterPanelState(open)

  return (
    <button
      ref={buttonRef}
      className={`lookbook-filters-toggle${open ? ' is-open' : ''}${count ? ' is-active' : ''}`}
      type="button"
      aria-expanded={panelState.expanded}
      aria-controls={panelId}
      aria-label={count ? `Filters, ${count} active` : 'Filters'}
      onClick={onToggle}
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
      {count ? (
        <span className="lookbook-filters-badge" aria-hidden="true">
          {count}
        </span>
      ) : null}
    </button>
  )
}

export function FiltersPanel({
  panelRef,
  panelId,
  open,
  children,
}: {
  panelRef?: Ref<HTMLDivElement>
  panelId: string
  open: boolean
  children: ReactNode
}) {
  const panelState = lookbookFilterPanelState(open)

  return (
    <div
      ref={panelRef}
      id={panelId}
      className={`lookbook-filter-panel${open ? ' is-open' : ''}`}
      aria-hidden={panelState.hidden}
      inert={panelState.inert}
    >
      <div className="surface-expand-inner lookbook-filter-panel-inner">
        <div className="lookbook-filter-panel-body">{children}</div>
      </div>
    </div>
  )
}
