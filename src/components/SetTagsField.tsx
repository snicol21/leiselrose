'use client'

import { useCallback, useRef, useState } from 'react'
import { ColorPickerSheet } from './ColorPickerSheet'
import { ColorSwatch } from './ColorSwatch'
import { TagPickerSheet } from './TagPickerSheet'
import {
  COLOR_TAG_OPTIONS,
  activeTagItems,
  catalogWithSelected,
  removeActiveTag,
  tagSelectionsEqual,
  type ActiveTagItem,
  type SetTagSelection,
} from '@/lib/set-tags'

function ActiveTagList({
  items,
  value,
  disabled,
  onChange,
  onCommit,
}: {
  items: ActiveTagItem[]
  value: SetTagSelection
  disabled: boolean
  onChange: (next: SetTagSelection) => void
  onCommit?: (next: SetTagSelection) => void
}) {
  if (!items.length) return <p className="meta">None selected</p>
  return (
    <ul className="active-tag-list">
      {items.map((item) => (
        <li key={`${item.kind}-${item.value}`} className="active-tag-pill">
          {item.kind === 'color' ? <ColorSwatch tag={item.value} /> : null}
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
  )
}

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
  const colorTriggerRef = useRef<HTMLButtonElement>(null)
  const tagTriggerRef = useRef<HTMLButtonElement>(null)
  const openedValueRef = useRef(value)
  const [colorsOpen, setColorsOpen] = useState(false)
  const [tagsOpen, setTagsOpen] = useState(false)
  const items = activeTagItems(value)
  const colorItems = items.filter((item) => item.kind === 'color')
  const otherItems = items.filter((item) => item.kind !== 'color')
  const colorCatalog = catalogWithSelected(COLOR_TAG_OPTIONS, value.colorTags)
  const otherCount = value.vibeTags.length + value.tags.length

  const closeColors = useCallback(() => {
    setColorsOpen(false)
    colorTriggerRef.current?.focus()
    if (onCommit && !tagSelectionsEqual(value, openedValueRef.current)) {
      onCommit(value)
    }
  }, [onCommit, value])

  const closeTags = useCallback(() => {
    setTagsOpen(false)
    tagTriggerRef.current?.focus()
    if (onCommit && !tagSelectionsEqual(value, openedValueRef.current)) {
      onCommit(value)
    }
  }, [onCommit, value])

  return (
    <div className="set-tags-field">
      <div className="set-tags-head">
        <p className="set-tags-label">{value.colorTags.length ? `Colors (${value.colorTags.length})` : 'Colors'}</p>
        <button
          ref={colorTriggerRef}
          className="btn btn-ghost"
          type="button"
          disabled={disabled}
          onClick={() => {
            openedValueRef.current = value
            setColorsOpen(true)
          }}
        >
          {value.colorTags.length ? 'Colors' : '+ Colors'}
        </button>
      </div>
      <ActiveTagList
        items={colorItems}
        value={value}
        disabled={disabled}
        onChange={onChange}
        onCommit={onCommit}
      />

      <div className="set-tags-head">
        <p className="set-tags-label">{otherCount > 0 ? `Tags (${otherCount})` : 'Tags'}</p>
        <button
          ref={tagTriggerRef}
          className="btn btn-ghost"
          type="button"
          disabled={disabled}
          onClick={() => {
            openedValueRef.current = value
            setTagsOpen(true)
          }}
        >
          {otherCount > 0 ? 'Edit tags' : 'Add tags'}
        </button>
      </div>
      <ActiveTagList
        items={otherItems}
        value={value}
        disabled={disabled}
        onChange={onChange}
        onCommit={onCommit}
      />

      {colorTagsName ? <input type="hidden" name={colorTagsName} value={value.colorTags.join(', ')} /> : null}
      {vibeTagsName ? <input type="hidden" name={vibeTagsName} value={value.vibeTags.join(', ')} /> : null}
      {studioTagsName
        ? value.tags.map((tag) => <input key={tag} type="hidden" name={studioTagsName} value={tag} />)
        : null}
      <ColorPickerSheet
        open={colorsOpen}
        selected={value.colorTags}
        available={colorCatalog}
        allowCustom
        kicker="Studio"
        title="Colors"
        onChange={(colorTags) => onChange({ ...value, colorTags })}
        onClose={closeColors}
      />
      <TagPickerSheet open={tagsOpen} value={value} onChange={onChange} onClose={closeTags} />
    </div>
  )
}
