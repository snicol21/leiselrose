'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { TagToggleChips } from './TagToggleChips'
import type { NailSetTag } from '@/lib/constants'

export function SetTagsEditor({ setId, tags }: { setId: number; tags: string[] }) {
  const router = useRouter()
  const [value, setValue] = useState(tags)
  const [error, setError] = useState('')

  async function save(next: NailSetTag[]) {
    setValue(next)
    setError('')
    const response = await fetch(`/api/studio/sets/${setId}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags: next }),
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      setError(data.error || 'Could not update tags.')
      return
    }
    router.refresh()
  }

  return (
    <div className="stack">
      <p className="meta">Tap tags to add or remove them.</p>
      <TagToggleChips value={value} onChange={save} />
      {error ? <p className="error">{error}</p> : null}
    </div>
  )
}
