'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { SCROLL_ROOT_SELECTOR } from '@/lib/scroll-root'
import {
  getActiveScrollTop,
  isRouteScrollPending,
  readRouteScroll,
  rememberRouteScroll,
  resetScrollToTop,
  restoreRouteScroll,
  routeScrollKey,
  shouldResetScrollOnRouteChange,
} from '@/lib/route-scroll'
import { scheduleScrollTileNudge } from '@/lib/scroll-tile-nudge'

const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

function currentRouteKey() {
  return routeScrollKey(window.location.pathname, window.location.search)
}

export function ScrollToTopOnRouteChange() {
  const pathname = usePathname()
  const previousPathname = useRef<string | null>(null)
  const previousKey = useRef<string | null>(null)
  const applyingRef = useRef(false)

  useEffect(() => {
    const saveIfIdle = () => {
      if (applyingRef.current) return
      if (isRouteScrollPending()) return
      rememberRouteScroll(currentRouteKey(), getActiveScrollTop())
    }

    const root = document.querySelector(SCROLL_ROOT_SELECTOR)
    window.addEventListener('scroll', saveIfIdle, { passive: true })
    if (root instanceof HTMLElement) {
      root.addEventListener('scroll', saveIfIdle, { passive: true })
    }

    return () => {
      window.removeEventListener('scroll', saveIfIdle)
      if (root instanceof HTMLElement) {
        root.removeEventListener('scroll', saveIfIdle)
      }
    }
  }, [])

  useLayoutEffect(() => {
    const previous = previousPathname.current
    previousPathname.current = pathname
    const destinationKey = currentRouteKey()
    if (
      !shouldResetScrollOnRouteChange({
        previousPathname: previous,
        nextPathname: pathname,
        hash: window.location.hash,
      })
    ) {
      previousKey.current = destinationKey
      return
    }

    if (previousKey.current && !isRouteScrollPending()) {
      rememberRouteScroll(previousKey.current, getActiveScrollTop())
    }

    previousKey.current = destinationKey
    let cancelled = false
    let restored = false
    const frames: number[] = []
    const timers: number[] = []
    let observer: MutationObserver | null = null

    const cancelRetries = () => {
      cancelled = true
    }

    const apply = () => {
      if (cancelled) return
      applyingRef.current = true
      if (isRouteScrollPending()) {
        resetScrollToTop()
        applyingRef.current = false
        return
      }
      restoreRouteScroll(readRouteScroll(destinationKey))
      restored = true
      scheduleScrollTileNudge()
      applyingRef.current = false
      observer?.disconnect()
      observer = null
    }

    apply()
    frames.push(window.requestAnimationFrame(apply))
    frames.push(
      window.requestAnimationFrame(() => {
        frames.push(window.requestAnimationFrame(apply))
      }),
    )
    timers.push(window.setTimeout(apply, 50))
    timers.push(window.setTimeout(apply, 120))
    timers.push(window.setTimeout(apply, 240))

    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        if (!cancelled && !restored) apply()
      })
      observer.observe(document.body, { childList: true, subtree: true })
    }

    const onUserScrollIntent = () => {
      if (restored) cancelRetries()
    }

    for (const eventName of USER_SCROLL_EVENTS) {
      window.addEventListener(eventName, onUserScrollIntent, { passive: true })
    }

    return () => {
      cancelled = true
      observer?.disconnect()
      for (const frame of frames) window.cancelAnimationFrame(frame)
      for (const timer of timers) window.clearTimeout(timer)
      for (const eventName of USER_SCROLL_EVENTS) {
        window.removeEventListener(eventName, onUserScrollIntent)
      }
    }
  }, [pathname])

  return null
}
