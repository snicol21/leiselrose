'use client'

import { useEffect, type RefObject } from 'react'

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function focusableNodes(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((node) => {
    if (node.tabIndex < 0) return false
    const style = window.getComputedStyle(node)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
}

export function useDialogFocus(
  active: boolean,
  focusRef?: RefObject<HTMLElement | null>,
  containerRef?: RefObject<HTMLElement | null>,
) {
  useEffect(() => {
    if (!active) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    focusRef?.current?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const root =
        containerRef?.current ??
        (focusRef?.current?.closest('[role="dialog"]') as HTMLElement | null) ??
        null
      if (!root) return
      const nodes = focusableNodes(root)
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      if (!first || !last) return
      const current = document.activeElement
      if (event.shiftKey && (current === first || !root.contains(current))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (current === last || !root.contains(current))) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus({ preventScroll: true })
    }
  }, [active, containerRef, focusRef])
}
