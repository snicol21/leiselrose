'use client'

import { useEffect } from 'react'
import { fieldRaisesKeyboard } from '@/lib/fixed-chrome'
import { getStudioScrollRoot } from '@/lib/scroll-root'

function revealField(node: EventTarget | null) {
  if (!(node instanceof HTMLElement)) return
  if (!fieldRaisesKeyboard(node)) return
  const root = getStudioScrollRoot()
  if (!root || !root.contains(node)) return
  const fieldBox = node.getBoundingClientRect()
  const rootBox = root.getBoundingClientRect()
  const pad = 16
  if (fieldBox.top >= rootBox.top + pad && fieldBox.bottom <= rootBox.bottom - pad) return
  const nextTop = root.scrollTop + (fieldBox.top - rootBox.top) - root.clientHeight / 2 + fieldBox.height / 2
  try {
    root.scrollTo({ top: Math.max(0, nextTop), left: 0, behavior: 'smooth' })
  } catch {
    root.scrollTop = Math.max(0, nextTop)
  }
}

export function StudioFieldScroll() {
  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      window.requestAnimationFrame(() => revealField(event.target))
    }
    document.addEventListener('focusin', onFocus)
    return () => document.removeEventListener('focusin', onFocus)
  }, [])

  return null
}
