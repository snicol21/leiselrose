'use client'

import { useState } from 'react'
import { ActionIcon } from './ActionIcon'

export function ShareButton({
  title,
  text,
  path,
  className = 'btn btn-ghost',
}: {
  title: string
  text?: string
  path: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  async function share() {
    const url = new URL(path, window.location.origin).toString()
    const payload = {
      title,
      text: text || `${title} by Leisel Rose`,
      url,
    }

    try {
      if (typeof navigator.share === 'function') {
        await navigator.share(payload)
        return
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }

    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      window.prompt('Copy this set link', url)
    }
  }

  return (
    <button className={className} type="button" onClick={() => void share()}>
      <ActionIcon name="share" />
      {copied ? 'Link copied!' : 'Share'}
    </button>
  )
}
