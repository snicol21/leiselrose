'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { LOADING_MIN_VISIBLE_MS, remainingMinVisibleMs } from '@/lib/delayed-loading'

type HoldState = {
  html: string
  host: Element
}

function loadingNode(scope: ParentNode): HTMLElement | null {
  return (
    scope.querySelector<HTMLElement>('.delayed-loading.is-visible') ??
    scope.querySelector<HTMLElement>('.page-enter > .skeleton-screen, .page-enter > .rose-loader, .page-enter .delayed-loading.is-visible .skeleton-screen, .page-enter .delayed-loading.is-visible .rose-loader')
  )
}

export function LoadingHold() {
  const [hold, setHold] = useState<HoldState | null>(null)
  const shownAtRef = useRef<number | null>(null)
  const snapshotRef = useRef<HoldState | null>(null)
  const hideTimerRef = useRef(0)

  useEffect(() => {
    const root = document.querySelector('.site-main') ?? document.body

    function clearHold() {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = 0
      shownAtRef.current = null
      snapshotRef.current = null
      setHold(null)
    }

    function sync() {
      const current = loadingNode(root)
      if (current) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = 0
        if (shownAtRef.current == null) shownAtRef.current = Date.now()
        const host = current.closest('.site-main') ?? current.parentElement
        if (host) {
          snapshotRef.current = { html: current.outerHTML, host }
        }
        setHold(null)
        return
      }

      const snapshot = snapshotRef.current
      if (!snapshot || shownAtRef.current == null) {
        clearHold()
        return
      }

      const remain = remainingMinVisibleMs(shownAtRef.current, Date.now(), LOADING_MIN_VISIBLE_MS)
      if (remain <= 0) {
        clearHold()
        return
      }

      setHold(snapshot)
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = window.setTimeout(() => {
        clearHold()
      }, remain)
    }

    const observer = new MutationObserver(() => sync())
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] })
    sync()
    return () => {
      observer.disconnect()
      window.clearTimeout(hideTimerRef.current)
    }
  }, [])

  if (!hold) return null

  return createPortal(
    <div
      className="loading-hold"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: hold.html }}
    />,
    hold.host,
  )
}
