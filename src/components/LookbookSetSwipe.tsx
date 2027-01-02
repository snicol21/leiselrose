'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import {
  motionPrefersReduced,
  setSwipeAxis,
  setSwipeDirection,
  shouldIgnoreSetSwipeStart,
} from '@/lib/motion'

function waitForSetPage() {
  return new Promise<void>((resolve) => {
    const started = Date.now()
    const tick = () => {
      if (document.querySelector('.share-set') || Date.now() - started > 700) {
        resolve()
        return
      }
      window.requestAnimationFrame(tick)
    }
    tick()
  })
}

function navigateToSet(router: { push: (href: string) => void }, href: string, direction: 'prev' | 'next') {
  if (motionPrefersReduced() || typeof document.startViewTransition !== 'function') {
    router.push(href)
    return
  }
  document.documentElement.dataset.setSwipe = direction
  const transition = document.startViewTransition(async () => {
    router.push(href)
    await waitForSetPage()
  })
  void transition.finished.finally(() => {
    if (document.documentElement.dataset.setSwipe === direction) {
      delete document.documentElement.dataset.setSwipe
    }
  })
}

export function LookbookSetSwipe({
  prevHref,
  nextHref,
}: {
  prevHref: string | null
  nextHref: string | null
}) {
  const router = useRouter()
  const start = useRef<{ x: number; y: number } | null>(null)
  const axis = useRef<'pending' | 'horizontal' | 'vertical'>('pending')

  useEffect(() => {
    if (prevHref) router.prefetch(prevHref)
    if (nextHref) router.prefetch(nextHref)
  }, [nextHref, prevHref, router])

  useEffect(() => {
    const onStart = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (document.querySelector('.photo-viewer')) return
      if (shouldIgnoreSetSwipeStart(event.clientX, window.innerWidth)) {
        start.current = null
        return
      }
      start.current = { x: event.clientX, y: event.clientY }
      axis.current = 'pending'
    }

    const onMove = (event: PointerEvent) => {
      if (!start.current) return
      const dx = event.clientX - start.current.x
      const dy = event.clientY - start.current.y
      if (axis.current === 'pending') axis.current = setSwipeAxis(dx, dy)
      if (axis.current === 'horizontal' && event.cancelable) event.preventDefault()
    }

    const onEnd = (event: PointerEvent) => {
      const origin = start.current
      start.current = null
      if (!origin || axis.current !== 'horizontal') return
      if (document.querySelector('.photo-viewer')) return
      const direction = setSwipeDirection(event.clientX - origin.x)
      if (direction === 'next' && nextHref) navigateToSet(router, nextHref, 'next')
      if (direction === 'prev' && prevHref) navigateToSet(router, prevHref, 'prev')
    }

    window.addEventListener('pointerdown', onStart)
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onEnd)
    window.addEventListener('pointercancel', onEnd)
    return () => {
      window.removeEventListener('pointerdown', onStart)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onEnd)
      window.removeEventListener('pointercancel', onEnd)
    }
  }, [nextHref, prevHref, router])

  return (
    <div className="set-swipe-hints" aria-hidden="true" data-set-swipe="">
      {prevHref ? <span className="set-swipe-hint is-prev" /> : null}
      {nextHref ? <span className="set-swipe-hint is-next" /> : null}
    </div>
  )
}
