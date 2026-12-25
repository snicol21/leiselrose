'use client'

import { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SetTagsField } from './SetTagsField'
import { useToast } from './ToastProvider'
import { isNailSetTag } from '@/lib/constants'
import {
  tagSelectionsEqual,
  uniqueFreeformTags,
  uniqueStudioTags,
  type SetTagSelection,
} from '@/lib/set-tags'

function selectionFromProps(tags: string[], colorTags: string[], vibeTags: string[]): SetTagSelection {
  return {
    tags: uniqueStudioTags(tags.filter(isNailSetTag)),
    colorTags: uniqueFreeformTags(colorTags),
    vibeTags: uniqueFreeformTags(vibeTags),
  }
}

export function SetTagsEditor({
  setId,
  tags,
  colorTags = [],
  vibeTags = [],
}: {
  setId: number
  tags: string[]
  colorTags?: string[]
  vibeTags?: string[]
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const initial = selectionFromProps(tags, colorTags, vibeTags)
  const [value, setValue] = useState(initial)
  const committedRef = useRef(initial)
  const requestIdRef = useRef(0)
  const [error, setError] = useState('')

  async function persist(next: SetTagSelection) {
    if (tagSelectionsEqual(next, committedRef.current)) return
    const requestId = ++requestIdRef.current
    const previous = committedRef.current
    setValue(next)
    setError('')
    try {
      const response = await fetch(`/api/studio/sets/${setId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tags: next.tags,
          colorTags: next.colorTags,
          vibeTags: next.vibeTags,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (requestId !== requestIdRef.current) return
      if (!response.ok) {
        setValue(previous)
        setError(data.error || 'Could not update tags.')
        return
      }
      committedRef.current = next
      showToast('Tags saved.')
      router.refresh()
    } catch {
      if (requestId !== requestIdRef.current) return
      setValue(previous)
      setError('Could not update tags.')
    }
  }

  return (
    <div
      className="set-tags-editor"
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <SetTagsField value={value} onChange={setValue} onCommit={persist} />
      {error ? <p className="error">{error}</p> : null}
    </div>
  )
}
