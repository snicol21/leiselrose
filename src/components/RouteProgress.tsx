'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { LOADING_MIN_VISIBLE_MS, remainingMinVisibleMs } from '@/lib/delayed-loading'
import {
  ROUTE_PROGRESS_SHOW_DELAY_MS,
  ROUTE_PROGRESS_START_EVENT,
  ROUTE_PROGRESS_TIMEOUT_MS,
  createRouteProgressShowDelay,
  routeKey,
  shouldFinishRouteProgress,
  shouldStartRouteProgress,
} from '@/lib/route-progress'

type ProgressState = 'idle' | 'loading' | 'finishing'

function currentLocationKey() {
  return routeKey(window.location.pathname, window.location.search)
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function subscribeNoop() {
  return () => undefined
}

function useIsClient() {
  return useSyncExternalStore(subscribeNoop, () => true, () => false)
}

export function RouteProgress() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const committedKey = routeKey(pathname, searchParams.toString())
  const isClient = useIsClient()
  const [state, setState] = useState<ProgressState>('idle')
  const [progress, setProgress] = useState(0)
  const startKeyRef = useRef<string | null>(null)
  const timeoutRef = useRef(0)
  const crawlRef = useRef(0)
  const finishTimerRef = useRef(0)
  const hideTimerRef = useRef(0)
  const showTimerRef = useRef(0)
  const shownAtRef = useRef<number | null>(null)
  const startRef = useRef<() => void>(() => undefined)
  const finishRef = useRef<() => void>(() => undefined)

  useEffect(() => {
    const showDelay = createRouteProgressShowDelay(ROUTE_PROGRESS_SHOW_DELAY_MS)

    function clearShowTimer() {
      window.clearTimeout(showTimerRef.current)
      showTimerRef.current = 0
      showDelay.cancel()
    }

    function clearTimers() {
      window.clearTimeout(timeoutRef.current)
      window.clearTimeout(finishTimerRef.current)
      window.clearTimeout(hideTimerRef.current)
      window.cancelAnimationFrame(crawlRef.current)
      clearShowTimer()
    }

    function finishProgress() {
      if (!startKeyRef.current) return
      const wasShown = showDelay.finish()
      startKeyRef.current = null
      window.clearTimeout(showTimerRef.current)
      showTimerRef.current = 0
      window.clearTimeout(timeoutRef.current)
      window.cancelAnimationFrame(crawlRef.current)
      if (!wasShown) {
        shownAtRef.current = null
        setProgress(0)
        setState('idle')
        return
      }
      const remain = remainingMinVisibleMs(shownAtRef.current, Date.now(), LOADING_MIN_VISIBLE_MS)
      const reduced = prefersReducedMotion()
      const complete = () => {
        shownAtRef.current = null
        setProgress(1)
        setState('finishing')
        finishTimerRef.current = window.setTimeout(() => {
          setState('idle')
          hideTimerRef.current = window.setTimeout(() => {
            setProgress(0)
          }, reduced ? 80 : 180)
        }, reduced ? 60 : 140)
      }
      if (remain > 0) {
        finishTimerRef.current = window.setTimeout(complete, remain)
        return
      }
      complete()
    }

    function startProgress() {
      const reduced = prefersReducedMotion()
      clearTimers()
      startKeyRef.current = currentLocationKey()
      setProgress(0)
      setState('idle')
      showDelay.start(startKeyRef.current, () => {
        if (!startKeyRef.current) return
        showTimerRef.current = 0
        shownAtRef.current = Date.now()
        setProgress(reduced ? 1 : 0.14)
        setState('loading')
        timeoutRef.current = window.setTimeout(() => {
          finishRef.current()
        }, ROUTE_PROGRESS_TIMEOUT_MS)

        if (reduced) return

        const startedAt = performance.now()
        const crawl = (now: number) => {
          if (!startKeyRef.current) return
          const elapsed = now - startedAt
          const next = Math.min(0.82, 0.14 + (1 - Math.exp(-elapsed / 720)) * 0.68)
          setProgress(next)
          crawlRef.current = window.requestAnimationFrame(crawl)
        }
        crawlRef.current = window.requestAnimationFrame(crawl)
      })
    }

    startRef.current = startProgress
    finishRef.current = finishProgress

    const onClick = (event: MouseEvent) => {
      const node = event.target
      if (!(node instanceof Element)) return
      const anchor = node.closest('a')
      if (!anchor) return
      if (
        !shouldStartRouteProgress({
          href: anchor.getAttribute('href'),
          currentUrl: window.location.href,
          origin: window.location.origin,
          button: event.button,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          defaultPrevented: event.defaultPrevented,
          target: anchor.getAttribute('target'),
          download: anchor.hasAttribute('download'),
        })
      ) {
        return
      }
      startRef.current()
    }

    const onPopState = () => {
      if (startKeyRef.current && currentLocationKey() === startKeyRef.current) finishRef.current()
    }

    const onProgrammaticStart = () => {
      startRef.current()
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onPopState)
    window.addEventListener(ROUTE_PROGRESS_START_EVENT, onProgrammaticStart)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener(ROUTE_PROGRESS_START_EVENT, onProgrammaticStart)
      clearTimers()
    }
  }, [])

  useEffect(() => {
    if (shouldFinishRouteProgress(startKeyRef.current, committedKey)) finishRef.current()
  }, [committedKey])

  if (!isClient) return null

  const reduced = prefersReducedMotion()
  const visible = state !== 'idle'
  const scale = reduced ? 1 : Math.max(progress, visible ? 0.14 : 0)
  const host = document.querySelector('.site-header') ?? document.body

  return createPortal(
    <div
      className={`route-progress${visible ? ' is-visible' : ''}${state === 'finishing' ? ' is-finishing' : ''}${reduced ? ' is-reduced' : ''}`}
      role="progressbar"
      aria-hidden={!visible}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={visible ? Math.round(scale * 100) : 0}
      style={{ transform: `scaleX(${scale})` }}
    />,
    host,
  )
}
