'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef } from 'react'
import {
  consumeHistoryTraversal,
  consumeNavScrollToTop,
  currentScrollEntryKey,
  getActiveScrollTop,
  installHistoryScrollEntries,
  isRouteScrollPending,
  markHistoryTraversal,
  readRouteScroll,
  rememberRouteScroll,
  resetScrollToTop,
  restoreRouteScroll,
  routeScrollKey,
  shouldResetScrollOnRouteChange,
} from '@/lib/route-scroll'

const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
const RESTORE_HOLD_MS = 1400

function reachableScrollTop(target: number) {
  const maxTop = Math.max(
    0,
    Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) -
      (window.innerHeight || 0),
  )
  return Math.min(target, maxTop)
}

export function ScrollToTopOnRouteChange() {
  const pathname = usePathname()
  const previousPathname = useRef<string | null>(null)
  const committedKey = useRef<string | null>(null)
  const applyingRef = useRef(false)
  const navigatingRef = useRef(false)
  const lastKnownTop = useRef(0)

  useEffect(() => {
    installHistoryScrollEntries()
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
    committedKey.current = currentScrollEntryKey()

    const saveIfIdle = () => {
      if (applyingRef.current || navigatingRef.current) return
      if (isRouteScrollPending()) return
      const key = currentScrollEntryKey()
      if (!key) return
      if (committedKey.current && key !== committedKey.current) return
      const top = getActiveScrollTop()
      if (top === 0 && lastKnownTop.current > 40 && readRouteScroll(key) > 0) return
      lastKnownTop.current = top
      rememberRouteScroll(key, top)
    }

    const saveBeforeNavigate = (event: Event) => {
      const node = event.target
      if (!(node instanceof Element)) return
      if (!node.closest('a') && !node.closest('.floating-back')) return
      if (isRouteScrollPending()) return
      const key = currentScrollEntryKey()
      if (!key) return
      const top = Math.max(getActiveScrollTop(), lastKnownTop.current)
      lastKnownTop.current = top
      rememberRouteScroll(key, top)
      navigatingRef.current = true
    }

    const onHistoryNav = () => {
      markHistoryTraversal()
    }

    window.addEventListener('scroll', saveIfIdle, { passive: true })
    window.addEventListener('popstate', onHistoryNav)
    document.addEventListener('pointerdown', saveBeforeNavigate, true)
    document.addEventListener('touchstart', saveBeforeNavigate, true)
    document.addEventListener('click', saveBeforeNavigate, true)
    return () => {
      window.removeEventListener('scroll', saveIfIdle)
      window.removeEventListener('popstate', onHistoryNav)
      document.removeEventListener('pointerdown', saveBeforeNavigate, true)
      document.removeEventListener('touchstart', saveBeforeNavigate, true)
      document.removeEventListener('click', saveBeforeNavigate, true)
    }
  }, [])

  useLayoutEffect(() => {
    const previous = previousPathname.current
    previousPathname.current = pathname
    const historyTraversal = consumeHistoryTraversal()
    const destinationKey = currentScrollEntryKey()
    committedKey.current = destinationKey
    const navDestinationKey = routeScrollKey(window.location.pathname, window.location.search)
    const forceNavTop = !historyTraversal && (consumeNavScrollToTop(navDestinationKey) || previous != null)
    if (forceNavTop && destinationKey) rememberRouteScroll(destinationKey, 0)
    if (
      !historyTraversal &&
      !shouldResetScrollOnRouteChange({
        previousPathname: previous,
        nextPathname: pathname,
        hash: window.location.hash,
      })
    ) {
      navigatingRef.current = false
      return
    }
    if (previous == null && !historyTraversal) {
      navigatingRef.current = false
      return
    }

    let cancelled = false
    let restored = false
    let pinnedTop = false
    let frame = 0
    let watchTimer = 0
    let holdTimer = 0
    let observer: MutationObserver | null = null
    const holdUntil = Date.now() + RESTORE_HOLD_MS
    const restoreTarget = historyTraversal && destinationKey ? readRouteScroll(destinationKey) : 0

    const stopWatching = () => {
      observer?.disconnect()
      observer = null
      if (frame) {
        window.cancelAnimationFrame(frame)
        frame = 0
      }
      if (watchTimer) {
        window.clearTimeout(watchTimer)
        watchTimer = 0
      }
      if (holdTimer) {
        window.clearTimeout(holdTimer)
        holdTimer = 0
      }
    }

    const holdRestore = () => {
      holdTimer = 0
      if (cancelled) return
      const target = historyTraversal ? restoreTarget : 0
      const reachable = reachableScrollTop(target)
      if ((!historyTraversal || target <= 0) && getActiveScrollTop() > 2) {
        applyingRef.current = true
        resetScrollToTop({ nudge: false })
        applyingRef.current = false
      } else if (target > 0 && (reachable + 2 < target || getActiveScrollTop() + 2 < reachable)) {
        applyingRef.current = true
        restoreRouteScroll(target, { nudge: false })
        applyingRef.current = false
      }
      if (Date.now() < holdUntil) {
        holdTimer = window.setTimeout(holdRestore, 80)
        return
      }
      navigatingRef.current = false
    }

    const apply = (nudge: boolean) => {
      if (cancelled || restored) return
      applyingRef.current = true
      if (isRouteScrollPending()) {
        const pendingTarget = historyTraversal ? restoreTarget : 0
        if (pendingTarget > 0 && reachableScrollTop(pendingTarget) + 2 >= pendingTarget) {
          restoreRouteScroll(pendingTarget, { nudge: false })
        } else if (!pinnedTop) {
          resetScrollToTop({ nudge: false })
          pinnedTop = true
        }
        applyingRef.current = false
        return
      }
      const target = historyTraversal ? restoreTarget : 0
      if (!historyTraversal || target <= 0) {
        resetScrollToTop({ nudge })
      } else {
        restoreRouteScroll(target, { nudge })
      }
      const reachable = reachableScrollTop(target)
      if (target > 0 && reachable + 2 < target) {
        applyingRef.current = false
        return
      }
      if (reachable > 0 && getActiveScrollTop() + 2 < reachable) {
        applyingRef.current = false
        return
      }
      restored = true
      applyingRef.current = false
      stopWatching()
      holdRestore()
    }

    const watchUntilReady = () => {
      watchTimer = 0
      if (cancelled || restored) return
      apply(true)
      if (!restored && !cancelled) {
        watchTimer = window.setTimeout(watchUntilReady, 120)
      }
    }

    apply(false)
    frame = window.requestAnimationFrame(() => {
      frame = 0
      apply(false)
    })

    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => {
        if (!cancelled && !restored) apply(false)
      })
      observer.observe(document.body, { childList: true, subtree: true })
    }

    watchTimer = window.setTimeout(watchUntilReady, 240)

    const onUserScrollIntent = () => {
      cancelled = true
      navigatingRef.current = false
      stopWatching()
    }

    for (const eventName of USER_SCROLL_EVENTS) {
      window.addEventListener(eventName, onUserScrollIntent, { passive: true })
    }

    return () => {
      cancelled = true
      stopWatching()
      for (const eventName of USER_SCROLL_EVENTS) {
        window.removeEventListener(eventName, onUserScrollIntent)
      }
    }
  }, [pathname])

  return null
}
