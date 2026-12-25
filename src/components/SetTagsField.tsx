'use client'

import { useCallback, useRef, useState } from 'react'
import { TagPickerSheet } from './TagPickerSheet'
import {
  activeTagItems,
  removeActiveTag,
  selectedTagCount,
  tagSelectionsEqual,
  type SetTagSelection,
} from '@/lib/set-tags'

export function SetTagsField({
  value,
  onChange,
  onCommit,
  disabled = false,
  colorTagsName,
  vibeTagsName,
  studioTagsName,
}: {
  value: SetTagSelection
  onChange: (next: SetTagSelection) => void
  onCommit?: (next: SetTagSelection) => void
  disabled?: boolean
  colorTagsName?: string
  vibeTagsName?: string
  studioTagsName?: string
}) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const openedValueRef = useRef(value)
  const [open, setOpen] = useState(false)
  const count = selectedTagCount(value)
  const items = activeTagItems(value)
  const closePicker = useCallback(() => {
    setOpen(false)
    triggerRef.current?.focus()
    if (onCommit && !tagSelectionsEqual(value, openedValueRef.current)) {
      onCommit(value)
    }
  }, [onCommit, value])

  return (
    <div className="set-tags-field">
      <div className="set-tags-head">
        <p className="set-tags-label">{count > 0 ? `Tags (${count})` : 'Tags'}</p>
        <button
          ref={triggerRef}
          className="btn btn-ghost"
          type="button"
          disabled={disabled}
          onClick={() => {
            openedValueRef.current = value
            setOpen(true)
          }}
        >
          {count > 0 ? 'Edit tags' : 'Add tags'}
        </button>
      </div>
      {items.length ? (
        <ul className="active-tag-list">
          {items.map((item) => (
            <li key={`${item.kind}-${item.value}`} className="active-tag-pill">
              {item.swatch ? (
                <span className="tag-swatch" style={{ background: item.swatch }} aria-hidden="true" />
              ) : null}
              <span className="active-tag-name">{item.label}</span>
              <button
                className="active-tag-remove"
                type="button"
                disabled={disabled}
                aria-label={`Remove ${item.label}`}
                onClick={() => {
                  const next = removeActiveTag(value, item)
                  onChange(next)
                  onCommit?.(next)
                }}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="meta">No tags</p>
      )}
      {colorTagsName ? <input type="hidden" name={colorTagsName} value={value.colorTags.join(', ')} /> : null}
      {vibeTagsName ? <input type="hidden" name={vibeTagsName} value={value.vibeTags.join(', ')} /> : null}
      {studioTagsName
        ? value.tags.map((tag) => <input key={tag} type="hidden" name={studioTagsName} value={tag} />)
        : null}
      {open ? (
        <TagPickerSheet open={open} value={value} onChange={onChange} onClose={closePicker} />
      ) : null}
    </div>
  )
}
