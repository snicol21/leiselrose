'use client'

import { NAIL_SET_TAGS, nailSetTagLabel, type NailSetTag } from '@/lib/constants'

export function TagToggleChips({
  value,
  onChange,
  name,
}: {
  value: string[]
  onChange?: (next: NailSetTag[]) => void
  name?: string
}) {
  const selected = new Set(value)

  return (
    <div className="tag-picker" role="group" aria-label="Studio tags">
      {NAIL_SET_TAGS.map((tag) => {
        const active = selected.has(tag)
        return (
          <button
            key={tag}
            className={`chip${active ? ' is-active' : ''}`}
            type="button"
            aria-pressed={active}
            onClick={() => {
              const next = active
                ? (value.filter((item) => item !== tag) as NailSetTag[])
                : ([...value, tag] as NailSetTag[])
              onChange?.(next)
            }}
          >
            {nailSetTagLabel(tag)}
            {name && active ? <input type="hidden" name={name} value={tag} /> : null}
          </button>
        )
      })}
    </div>
  )
}
