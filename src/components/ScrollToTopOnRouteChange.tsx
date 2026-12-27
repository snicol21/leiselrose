'use client'

import { usePathname } from 'next/navigation'
import { useLayoutEffect, useRef } from 'react'
import { resetScrollToTop, shouldResetScrollOnRouteChange } from '@/lib/route-scroll'

const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

export function ScrollToTopOnRouteChange() {
  const pathname = usePathname()
  const previousPathname = useRef<string | null>(null)

  useLayoutEffect(() => {
    const previous = previousPathname.current
    previousPathname.current = pathname
    if (
      !shouldResetScrollOnRouteChange({
        previousPathname: previous,
        nextPathname: pathname,
        hash: window.location.hash,
      })
    ) {
      return
    }

    let cancelled = false
    const frames: number[] = []
    const timers: number[] = []

    const cancel = () => {
      cancelled = true
    }

    const resetIfIdle = () => {
      if (!cancelled) resetScrollToTop()
    }

    resetScrollToTop()
    frames.push(window.requestAnimationFrame(resetIfIdle))
    frames.push(
      window.requestAnimationFrame(() => {
        frames.push(window.requestAnimationFrame(resetIfIdle))
      }),
    )
    timers.push(window.setTimeout(resetIfIdle, 50))
    timers.push(window.setTimeout(resetIfIdle, 120))

    for (const eventName of USER_SCROLL_EVENTS) {
      window.addEventListener(eventName, cancel, { passive: true })
    }

    return () => {
      cancelled = true
      for (const frame of frames) window.cancelAnimationFrame(frame)
      for (const timer of timers) window.clearTimeout(timer)
      for (const eventName of USER_SCROLL_EVENTS) {
        window.removeEventListener(eventName, cancel)
      }
    }
  }, [pathname])

  return null
}
