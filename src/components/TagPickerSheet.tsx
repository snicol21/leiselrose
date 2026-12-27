'use client'

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useDialogFocus } from './useDialogFocus'
import { usePresence } from './usePresence'
import { presenceClassName } from '@/lib/surface-transition'
import { nailSetTagLabel, type NailSetTag } from '@/lib/constants'
import {
  COLOR_TAG_OPTIONS,
  VIBE_TAG_OPTIONS,
  addCustomFreeformTag,
  canAddCustomTag,
  catalogWithSelected,
  colorTagSwatch,
  emptyTagSelection,
  filterTagOptions,
  hasFreeformTag,
  selectedTagCount,
  studioTagOptions,
  toggleFreeformTag,
  toggleStudioTag,
  type SetTagSelection,
} from '@/lib/set-tags'

function TagChoice({
  label,
  active,
  swatch,
  onToggle,
}: {
  label: string
  active: boolean
  swatch?: string
  onToggle: () => void
}) {
  return (
    <button
      className={`chip tag-choice${active ? ' is-active' : ''}`}
      type="button"
      aria-pressed={active}
      onClick={onToggle}
    >
      {swatch ? <span className="tag-swatch" style={{ background: swatch }} aria-hidden="true" /> : null}
      {active ? (
        <span className="tag-choice-check" aria-hidden="true">
          ✓
        </span>
      ) : null}
      {label}
    </button>
  )
}

export function TagPickerSheet({
  open,
  value,
  onChange,
  onClose,
}: {
  open: boolean
  value: SetTagSelection
  onChange: (next: SetTagSelection) => void
  onClose: () => void
}) {
  const titleId = useId()
  const searchId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const count = selectedTagCount(value)
  const { mounted, exiting } = usePresence(open)

  const colorOptions = useMemo(
    () => catalogWithSelected(COLOR_TAG_OPTIONS, value.colorTags),
    [value.colorTags],
  )
  const vibeOptions = useMemo(
    () => catalogWithSelected(VIBE_TAG_OPTIONS, value.vibeTags),
    [value.vibeTags],
  )
  const studioOptions = useMemo(() => studioTagOptions(), [])

  const visibleColors = filterTagOptions(colorOptions, query)
  const visibleVibes = filterTagOptions(vibeOptions, query)
  const visibleStudio = filterTagOptions(studioOptions, query, nailSetTagLabel)
  const canAddColor = canAddCustomTag(query, colorOptions)
  const canAddVibe = canAddCustomTag(query, vibeOptions)
  const hasVisible = visibleColors.length + visibleVibes.length + visibleStudio.length > 0

  useDialogFocus(open, closeRef, panelRef)

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!mounted || typeof document === 'undefined') return null

  function toggleColor(tag: string) {
    onChange({ ...value, colorTags: toggleFreeformTag(value.colorTags, tag) })
  }

  function toggleVibe(tag: string) {
    onChange({ ...value, vibeTags: toggleFreeformTag(value.vibeTags, tag) })
  }

  function toggleStudio(tag: NailSetTag) {
    onChange({ ...value, tags: toggleStudioTag(value.tags, tag) })
  }

  return createPortal(
    <div className={`${presenceClassName('share-sheet', open, exiting)} tag-picker-sheet`} role="presentation" inert={exiting || undefined}>
      <button className="share-sheet-backdrop" type="button" aria-label="Close tag picker" onClick={onClose} />
      <div
        ref={panelRef}
        className="share-sheet-panel tag-picker-sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="tag-picker-sheet-head">
          <div>
            <p className="kicker">Studio</p>
            <h2 id={titleId}>Edit tags</h2>
            <p className="meta">{count} selected</p>
          </div>
          <button ref={closeRef} className="btn btn-ghost" type="button" onClick={onClose}>
            Done
          </button>
        </div>

        <div className="tag-picker-sheet-body">
          <div className="field">
            <label htmlFor={searchId}>Filter tags</label>
            <input
              id={searchId}
              className="search"
              type="search"
              placeholder="Filter tags..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
          </div>

          {visibleColors.length || canAddColor ? (
            <section className="tag-picker-group" aria-labelledby={`${titleId}-colors`}>
              <h3 id={`${titleId}-colors`}>Colors</h3>
              <div className="tag-picker" role="group" aria-label="Color tags">
                {visibleColors.map((tag) => (
                  <TagChoice
                    key={`color-${tag}`}
                    label={tag}
                    active={hasFreeformTag(value.colorTags, tag)}
                    swatch={colorTagSwatch(tag)}
                    onToggle={() => toggleColor(tag)}
                  />
                ))}
              </div>
              {canAddColor ? (
                <button
                  className="btn btn-ghost tag-picker-add"
                  type="button"
                  onClick={() => onChange({ ...value, colorTags: addCustomFreeformTag(value.colorTags, query) })}
                >
                  Add {query.trim()} as a color
                </button>
              ) : null}
            </section>
          ) : null}

          {visibleVibes.length || canAddVibe ? (
            <section className="tag-picker-group" aria-labelledby={`${titleId}-vibes`}>
              <h3 id={`${titleId}-vibes`}>Vibes</h3>
              <div className="tag-picker" role="group" aria-label="Vibe tags">
                {visibleVibes.map((tag) => (
                  <TagChoice
                    key={`vibe-${tag}`}
                    label={tag}
                    active={hasFreeformTag(value.vibeTags, tag)}
                    onToggle={() => toggleVibe(tag)}
                  />
                ))}
              </div>
              {canAddVibe ? (
                <button
                  className="btn btn-ghost tag-picker-add"
                  type="button"
                  onClick={() => onChange({ ...value, vibeTags: addCustomFreeformTag(value.vibeTags, query) })}
                >
                  Add {query.trim()} as a vibe
                </button>
              ) : null}
            </section>
          ) : null}

          {visibleStudio.length ? (
            <section className="tag-picker-group" aria-labelledby={`${titleId}-studio`}>
              <h3 id={`${titleId}-studio`}>Studio tags</h3>
              <div className="tag-picker" role="group" aria-label="Studio tags">
                {visibleStudio.map((tag) => (
                  <TagChoice
                    key={`studio-${tag}`}
                    label={nailSetTagLabel(tag)}
                    active={value.tags.includes(tag as NailSetTag)}
                    onToggle={() => toggleStudio(tag as NailSetTag)}
                  />
                ))}
              </div>
            </section>
          ) : null}

          {!hasVisible && !canAddColor && !canAddVibe ? (
            <p className="meta">No tags match that filter.</p>
          ) : null}
        </div>

        <div className="tag-picker-sheet-foot">
          <button
            className="btn btn-ghost"
            type="button"
            disabled={count === 0}
            onClick={() => onChange(emptyTagSelection())}
          >
            Clear all
          </button>
          <button className="btn btn-primary" type="button" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
