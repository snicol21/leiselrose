'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef } from 'react'
import {
  setSwipeAxis,
  setSwipeDirection,
  shouldIgnoreSetSwipeStart,
} from '@/lib/motion'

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
      if (direction === 'next' && nextHref) router.push(nextHref)
      if (direction === 'prev' && prevHref) router.push(prevHref)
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
