import { SCROLL_ROOT_SELECTOR } from '@/lib/scroll-root'

const LOCK_CLASS = 'is-overlay-open'

type SavedOverflow = {
  htmlOverflow: string
  bodyOverflow: string
  rootOverflow: string
}

let lockCount = 0
let saved: SavedOverflow | null = null

function scrollRoot(): { style: { overflow: string } } | null {
  if (typeof document === 'undefined') return null
  const root = document.querySelector(SCROLL_ROOT_SELECTOR)
  if (!root || typeof root !== 'object' || !('style' in root)) return null
  return root as { style: { overflow: string } }
}

export function lockOverlayScroll(): () => void {
  if (typeof document === 'undefined') return () => undefined

  const html = document.documentElement
  const body = document.body
  const root = scrollRoot()

  if (lockCount === 0) {
    saved = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      rootOverflow: root?.style.overflow ?? '',
    }
    html.classList.add(LOCK_CLASS)
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (root) root.style.overflow = 'hidden'
  }
  lockCount += 1

  return () => {
    lockCount = Math.max(0, lockCount - 1)
    if (lockCount > 0 || !saved) return
    html.classList.remove(LOCK_CLASS)
    html.style.overflow = saved.htmlOverflow
    body.style.overflow = saved.bodyOverflow
    if (root) root.style.overflow = saved.rootOverflow
    saved = null
  }
}
