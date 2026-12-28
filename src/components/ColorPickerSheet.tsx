'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ColorSwatch } from './ColorSwatch'
import { useDialogFocus } from './useDialogFocus'
import { useOverlayScrollLock } from './useOverlayScrollLock'
import { usePresence } from './usePresence'
import { presenceClassName } from '@/lib/surface-transition'
import { formatTagDisplayLabel } from '@/lib/constants'
import {
  addCustomFreeformTag,
  canAddCustomTag,
  catalogWithSelected,
  filterTagOptions,
  groupColorTags,
  hasFreeformTag,
  toggleFreeformTag,
  type ColorTagGroup,
} from '@/lib/set-tags'

function ColorChoice({
  tag,
  active,
  onToggle,
}: {
  tag: string
  active: boolean
  onToggle: () => void
}) {
  const label = formatTagDisplayLabel(tag)
  return (
    <button
      className={`chip tag-choice color-choice${active ? ' is-active' : ''}`}
      type="button"
      aria-pressed={active}
      onClick={onToggle}
    >
      <ColorSwatch tag={tag} />
      {active ? (
        <span className="tag-choice-check" aria-hidden="true">
          ✓
        </span>
      ) : null}
      {label}
    </button>
  )
}

export function ColorPickerSheet({
  open,
  selected,
  available,
  allowCustom = false,
  kicker = 'Lookbook',
  title = 'Colors',
  onChange,
  onClose,
}: {
  open: boolean
  selected: string[]
  available: string[]
  allowCustom?: boolean
  kicker?: string
  title?: string
  onChange: (next: string[]) => void
  onClose: () => void
}) {
  const titleId = useId()
  const searchId = useId()
  const closeRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState(selected)
  const [sessionOpen, setSessionOpen] = useState(open)
  const draftRef = useRef(selected)
  const dirtyRef = useRef(false)
  if (open !== sessionOpen) {
    setSessionOpen(open)
    if (open) setDraft(selected)
  }
  const { mounted, exiting } = usePresence(open)
  const catalog = useMemo(
    () => (allowCustom ? catalogWithSelected(available, draft) : available),
    [allowCustom, available, draft],
  )
  const visible = filterTagOptions(catalog, query, formatTagDisplayLabel)
  const groups = useMemo(() => groupColorTags(visible), [visible])
  const canAdd = allowCustom && canAddCustomTag(query, catalog)

  useDialogFocus(open, closeRef, panelRef)
  useOverlayScrollLock(open)

  const closePicker = useCallback(() => {
    dirtyRef.current = false
    setQuery('')
    onClose()
  }, [onClose])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closePicker()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [open, closePicker])

  if (!mounted || typeof document === 'undefined') return null

  function commitColors(next: string[]) {
    dirtyRef.current = true
    draftRef.current = next
    setDraft(next)
    onChange(next)
  }

  function currentDraft() {
    return dirtyRef.current ? draftRef.current : draft
  }

  function toggleColor(tag: string) {
    commitColors(toggleFreeformTag(currentDraft(), tag))
  }

  return createPortal(
    <div
      className={`${presenceClassName('share-sheet', open, exiting)} color-picker-sheet`}
      role="presentation"
      inert={exiting || undefined}
    >
      <button className="share-sheet-backdrop" type="button" aria-label="Close color picker" onClick={closePicker} />
      <div
        ref={panelRef}
        className="share-sheet-panel color-picker-sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="color-picker-sheet-head">
          <div>
            <p className="kicker">{kicker}</p>
            <h2 id={titleId}>{title}</h2>
            <p className="meta">{draft.length ? `${draft.length} selected` : 'Pick one or more colors'}</p>
          </div>
          <button ref={closeRef} className="btn btn-ghost" type="button" onClick={closePicker}>
            Done
          </button>
        </div>

        <div className="color-picker-sheet-body">
          <div className="field">
            <label htmlFor={searchId}>Search colors</label>
            <input
              id={searchId}
              className="search"
              type="search"
              placeholder="Search colors..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
          </div>

          {draft.length ? (
            <div className="color-picker-selected" role="list" aria-label="Selected colors">
              {draft.map((tag) => (
                <button
                  key={tag}
                  className="color-picker-chip"
                  type="button"
                  role="listitem"
                  aria-label={`Remove ${formatTagDisplayLabel(tag)}`}
                  onClick={() => toggleColor(tag)}
                >
                  <ColorSwatch tag={tag} />
                  <span>{formatTagDisplayLabel(tag)}</span>
                  <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          ) : null}

          {groups.map((group: ColorTagGroup) => (
            <section key={group.label} className="tag-picker-group" aria-label={group.label}>
              <h3>{group.label}</h3>
              <div className="tag-picker" role="group" aria-label={`${group.label} colors`}>
                {group.options.map((tag) => (
                  <ColorChoice
                    key={tag}
                    tag={tag}
                    active={hasFreeformTag(draft, tag)}
                    onToggle={() => toggleColor(tag)}
                  />
                ))}
              </div>
            </section>
          ))}

          {canAdd ? (
            <button
              className="btn btn-ghost tag-picker-add"
              type="button"
              onClick={() => commitColors(addCustomFreeformTag(currentDraft(), query))}
            >
              Add {formatTagDisplayLabel(query)} as a color
            </button>
          ) : null}

          {!groups.length && !canAdd ? <p className="meta">No colors match that search.</p> : null}
        </div>

        <div className="color-picker-sheet-foot">
          <button
            className="btn btn-ghost"
            type="button"
            disabled={draft.length === 0}
            onClick={() => commitColors([])}
          >
            Clear colors
          </button>
          <button className="btn btn-primary" type="button" onClick={closePicker}>
            Done
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
