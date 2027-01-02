import { getStudioScrollRoot } from '@/lib/scroll-root'

const USER_INTENT_EVENTS = ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'] as const
const NUDGE_PX = 1

export type ScrollTileNudgeHandle = {
  cancel: () => void
}

type ScrollSurface = {
  scrollTop: number
  scrollLeft: number
  scrollHeight: number
  clientHeight: number
  scrollTo?: {
    (options?: ScrollToOptions): void
    (x: number, y: number): void
  }
}

let activeNudge: ScrollTileNudgeHandle | null = null

function idleHandle(): ScrollTileNudgeHandle {
  return { cancel() {} }
}

function studioScrollSurface(): ScrollSurface | null {
  const root = getStudioScrollRoot()
  if (!root) return null
  return root
}

function windowScrollSurface(): ScrollSurface | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null
  const studio = studioScrollSurface()
  if (studio) return studio
  const doc = document.documentElement
  if (!doc) return null
  return {
    get scrollTop() {
      return window.scrollY || doc.scrollTop || 0
    },
    set scrollTop(value: number) {
      doc.scrollTop = value
    },
    get scrollLeft() {
      return window.scrollX || doc.scrollLeft || 0
    },
    set scrollLeft(value: number) {
      doc.scrollLeft = value
    },
    get scrollHeight() {
      return Math.max(doc.scrollHeight || 0, document.body?.scrollHeight || 0)
    },
    get clientHeight() {
      return window.innerHeight || doc.clientHeight || 0
    },
    scrollTo: ((options?: ScrollToOptions | number, y?: number) => {
      if (typeof options === 'number') {
        window.scrollTo(options, y ?? 0)
        return
      }
      window.scrollTo(options ?? {})
    }) as ScrollSurface['scrollTo'],
  }
}

function scrollSurfaceTo(surface: ScrollSurface, top: number, left: number): void {
  if (typeof surface.scrollTo === 'function') {
    try {
      surface.scrollTo({ top, left, behavior: 'instant' as ScrollBehavior })
    } catch {
      try {
        surface.scrollTo(left, top)
      } catch {
      }
    }
  }
  surface.scrollTop = top
  surface.scrollLeft = left
}

export function startScrollTileNudge(): ScrollTileNudgeHandle {
  if (typeof window === 'undefined' || typeof document === 'undefined') return idleHandle()
  if (typeof window.requestAnimationFrame !== 'function') return idleHandle()

  const surface = windowScrollSurface()
  if (!surface) return idleHandle()

  const originTop = surface.scrollTop
  const originLeft = surface.scrollLeft
  const maxTop = Math.max(0, (surface.scrollHeight || 0) - (surface.clientHeight || 0))
  if (maxTop <= 0) return idleHandle()

  const nudgedTop =
    originTop > 0 ? Math.max(0, originTop - NUDGE_PX) : Math.min(maxTop, originTop + NUDGE_PX)
  if (nudgedTop === originTop) return idleHandle()

  let cancelled = false
  let restored = false
  let frame = 0

  const restoreOrigin = () => {
    if (restored) return
    restored = true
    if (Math.abs(surface.scrollTop - nudgedTop) > 1) return
    scrollSurfaceTo(surface, originTop, originLeft)
  }

  const detach = () => {
    for (const eventName of USER_INTENT_EVENTS) {
      window.removeEventListener(eventName, onUserIntent)
    }
  }

  const onUserIntent = () => {
    if (cancelled) return
    cancelled = true
    window.cancelAnimationFrame(frame)
    detach()
  }

  for (const eventName of USER_INTENT_EVENTS) {
    window.addEventListener(eventName, onUserIntent, { passive: true })
  }

  scrollSurfaceTo(surface, nudgedTop, originLeft)

  frame = window.requestAnimationFrame(() => {
    if (cancelled) return
    if (Math.abs(surface.scrollTop - nudgedTop) > 1) {
      detach()
      return
    }
    restoreOrigin()
    detach()
  })

  return {
    cancel() {
      if (cancelled) {
        detach()
        return
      }
      cancelled = true
      window.cancelAnimationFrame(frame)
      detach()
      restoreOrigin()
    },
  }
}

export function scheduleScrollTileNudge(): ScrollTileNudgeHandle {
  activeNudge?.cancel()
  const handle = startScrollTileNudge()
  activeNudge = handle
  return {
    cancel() {
      handle.cancel()
      if (activeNudge === handle) activeNudge = null
    },
  }
}
