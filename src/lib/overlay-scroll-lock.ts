import { peekNavScrollToTopKey } from '@/lib/route-scroll'
import { getScrollTop, getStudioScrollRoot, scrollActiveRootTo } from '@/lib/scroll-root'
import { freezeSafeAreaInsetBottom, publishSafeAreaInsetBottom } from '@/lib/safe-area-insets'

const LOCK_CLASS = 'is-overlay-open'

type SavedLock = {
  htmlOverflow: string
  bodyOverflow: string
  bodyPosition: string
  bodyTop: string
  bodyLeft: string
  bodyRight: string
  bodyWidth: string
  scrollY: number
  pathname: string
  studioRoot: HTMLElement | null
  studioOverflow: string
}

let lockCount = 0
let saved: SavedLock | null = null

export function lockOverlayScroll(): () => void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return () => undefined

  const html = document.documentElement
  const body = document.body

  if (lockCount === 0) {
    const studioRoot = getStudioScrollRoot()
    const scrollY = studioRoot ? getScrollTop() : window.scrollY || html.scrollTop || 0
    saved = {
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      bodyPosition: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyWidth: body.style.width,
      scrollY,
      pathname: window.location?.pathname || '',
      studioRoot,
      studioOverflow: studioRoot?.style.overflow || '',
    }

    freezeSafeAreaInsetBottom()
    html.classList.add(LOCK_CLASS)
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (studioRoot) {
      studioRoot.style.overflow = 'hidden'
    } else {
      body.style.position = 'fixed'
      body.style.top = `-${scrollY}px`
      body.style.left = '0'
      body.style.right = '0'
      body.style.width = '100%'
    }
  }
  lockCount += 1

  return () => {
    lockCount = Math.max(0, lockCount - 1)
    if (lockCount > 0 || !saved) return
    html.classList.remove(LOCK_CLASS)
    html.style.overflow = saved.htmlOverflow
    body.style.overflow = saved.bodyOverflow
    body.style.position = saved.bodyPosition
    body.style.top = saved.bodyTop
    body.style.left = saved.bodyLeft
    body.style.right = saved.bodyRight
    body.style.width = saved.bodyWidth
    if (saved.studioRoot) saved.studioRoot.style.overflow = saved.studioOverflow
    const restoreY = saved.scrollY
    const lockedPathname = saved.pathname
    const studioRoot = saved.studioRoot
    saved = null
    if ((window.location?.pathname || '') !== lockedPathname || peekNavScrollToTopKey()) {
      if (studioRoot) scrollActiveRootTo(0, 'auto')
      else window.scrollTo(0, 0)
    } else if (studioRoot) {
      studioRoot.scrollTop = restoreY
    } else {
      window.scrollTo(0, restoreY)
    }

    publishSafeAreaInsetBottom()
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => publishSafeAreaInsetBottom())
    }
    if (typeof window.setTimeout === 'function') {
      window.setTimeout(() => publishSafeAreaInsetBottom(), 50)
      window.setTimeout(() => publishSafeAreaInsetBottom(), 300)
    }
  }
}
