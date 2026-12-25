'use client'

import { useState } from 'react'
import { ActionIcon } from './ActionIcon'

export function ShareButton({
  title,
  text,
  path,
  className = 'btn btn-ghost',
  iconOnly = false,
}: {
  title: string
  text?: string
  path: string
  className?: string
  iconOnly?: boolean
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
    <button
      className={className}
      type="button"
      onClick={() => void share()}
      aria-label={iconOnly ? (copied ? 'Link copied' : 'Share set') : undefined}
      title={iconOnly ? (copied ? 'Link copied' : 'Share set') : undefined}
    >
      <ActionIcon name="share" />
      {iconOnly ? <span className="sr-only">{copied ? 'Link copied!' : 'Share'}</span> : copied ? 'Link copied!' : 'Share'}
    </button>
  )
}
