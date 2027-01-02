import { getScrollTop, getStudioScrollRoot, scrollActiveRootTo } from '@/lib/scroll-root'
import { scheduleScrollTileNudge, type ScrollTileNudgeHandle } from '@/lib/scroll-tile-nudge'

export type IosResumeRepaintHandle = {
  cancel: () => void
}

function restoreWindowScroll(top: number, left: number): void {
  if (typeof window === 'undefined') return
  if (getStudioScrollRoot()) {
    scrollActiveRootTo(top, 'instant')
    return
  }
  if (typeof window.scrollTo !== 'function') return
  try {
    window.scrollTo({ top, left, behavior: 'instant' })
  } catch {
    try {
      window.scrollTo(left, top)
    } catch {
    }
  }
}

export function shouldRepaintOnVisibilityChange(visibilityState: string | undefined): boolean {
  return visibilityState === 'visible'
}

export function shouldRepaintOnPageShow(persisted: boolean | undefined): boolean {
  return persisted === true
}

export function startIosResumeRepaint(): IosResumeRepaintHandle {
  const idle: IosResumeRepaintHandle = { cancel() {} }
  if (typeof window === 'undefined' || typeof document === 'undefined') return idle

  const currentY = getScrollTop()
  const currentX = window.scrollX

  let cancelled = false
  let userMoved = false
  let frame = 0
  let nudge: ScrollTileNudgeHandle | null = null
  const intentEvents = ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'] as const

  const restoreScroll = () => {
    restoreWindowScroll(currentY, currentX)
  }

  const onUserIntent = () => {
    userMoved = true
  }

  for (const eventName of intentEvents) {
    window.addEventListener(eventName, onUserIntent, { passive: true })
  }

  restoreScroll()
  nudge = scheduleScrollTileNudge()

  frame = window.requestAnimationFrame(() => {
    if (cancelled || userMoved) return
    restoreScroll()
  })

  const detach = () => {
    for (const eventName of intentEvents) {
      window.removeEventListener(eventName, onUserIntent)
    }
  }

  return {
    cancel() {
      cancelled = true
      window.cancelAnimationFrame(frame)
      nudge?.cancel()
      detach()
      if (!userMoved) restoreScroll()
    },
  }
}

export function bindIosResumeRepaint(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined
  }

  let active: IosResumeRepaintHandle | null = null

  const schedule = () => {
    active?.cancel()
    active = startIosResumeRepaint()
  }

  const onVisibilityChange = () => {
    if (shouldRepaintOnVisibilityChange(document.visibilityState)) schedule()
  }

  const onPageShow = (event: PageTransitionEvent) => {
    if (shouldRepaintOnPageShow(event.persisted)) schedule()
  }

  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pageshow', onPageShow as EventListener)

  return () => {
    active?.cancel()
    active = null
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.removeEventListener('pageshow', onPageShow as EventListener)
  }
}
