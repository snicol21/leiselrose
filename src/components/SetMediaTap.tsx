'use client'

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import {
  DOUBLE_TAP_FAVORITE_MS,
  SET_FAVORITE_EVENT,
  isDoubleTap,
  lightFavoriteHaptic,
  motionPrefersReduced,
} from '@/lib/motion'

type TapPoint = { t: number; x: number; y: number }

function paintRoseBurst(x: number, y: number) {
  if (motionPrefersReduced()) return
  const node = document.createElement('span')
  node.className = 'favorite-tap-burst'
  node.setAttribute('aria-hidden', 'true')
  node.style.left = `${x}px`
  node.style.top = `${y}px`
  document.body.appendChild(node)
  window.setTimeout(() => node.remove(), 300)
}

function favoriteRoot(node: HTMLElement | null) {
  return node?.closest('article, .share-set') ?? node
}

function waitForDestination() {
  return new Promise<void>((resolve) => {
    const started = Date.now()
    const tick = () => {
      if (document.querySelector('.share-set [data-set-cover]') || Date.now() - started > 700) {
        resolve()
        return
      }
      window.requestAnimationFrame(tick)
    }
    tick()
  })
}

export function SetMediaTap({
  setId,
  href,
  onSingleActivate,
  children,
}: {
  setId: string | number
  href?: string
  onSingleActivate?: () => void
  children: ReactNode
}) {
  const lastTap = useRef<TapPoint | null>(null)
  const pending = useRef(0)
  const passThrough = useRef(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    return () => {
      if (pending.current) window.clearTimeout(pending.current)
    }
  }, [])

  function clearPending() {
    if (!pending.current) return
    window.clearTimeout(pending.current)
    pending.current = 0
  }

  function runSingleActivate() {
    pending.current = 0
    lastTap.current = null
    if (onSingleActivate) {
      onSingleActivate()
      return
    }
    const link = rootRef.current?.querySelector('a.photo-open')
    if (!(link instanceof HTMLAnchorElement)) return
    passThrough.current = true
    link.click()
  }

  function activateSingle() {
    const reduced = motionPrefersReduced()
    if (!href || reduced || typeof document.startViewTransition !== 'function') {
      runSingleActivate()
      return
    }
    document.documentElement.dataset.coverTransition = 'running'
    const transition = document.startViewTransition(async () => {
      runSingleActivate()
      await waitForDestination()
    })
    void transition.finished.finally(() => {
      if (document.documentElement.dataset.coverTransition === 'running') {
        delete document.documentElement.dataset.coverTransition
      }
    })
  }

  function favoriteFromTap(x: number, y: number) {
    lightFavoriteHaptic()
    paintRoseBurst(x, y)
    const root = favoriteRoot(rootRef.current)
    root?.dispatchEvent(
      new CustomEvent(SET_FAVORITE_EVENT, {
        bubbles: true,
        detail: { setId: String(setId) },
      }),
    )
  }

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (passThrough.current) {
      passThrough.current = false
      return
    }
    if (event.defaultPrevented) return
    if (event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.closest('button.heart-toggle, .card-photo-actions, .card-action')) return
    if (event.detail === 0) return
    if (target.closest('button.photo-open') == null && target.closest('a.photo-open') == null) return

    const point = { t: Date.now(), x: event.clientX, y: event.clientY }
    if (isDoubleTap(lastTap.current, point)) {
      event.preventDefault()
      event.stopPropagation()
      clearPending()
      lastTap.current = null
      favoriteFromTap(point.x, point.y)
      return
    }

    event.preventDefault()
    event.stopPropagation()
    lastTap.current = point
    clearPending()
    pending.current = window.setTimeout(activateSingle, DOUBLE_TAP_FAVORITE_MS)
  }

  return (
    <div ref={rootRef} className="set-media-tap" data-double-tap-media="" onClickCapture={onClickCapture}>
      {children}
    </div>
  )
}
