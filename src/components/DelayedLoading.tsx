'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  LOADING_MIN_VISIBLE_MS,
  LOADING_SHOW_DELAY_MS,
  remainingMinVisibleMs,
} from '@/lib/delayed-loading'

export function DelayedLoading({
  active = true,
  children,
  delayMs = LOADING_SHOW_DELAY_MS,
  minVisibleMs = LOADING_MIN_VISIBLE_MS,
}: {
  active?: boolean
  children: ReactNode
  delayMs?: number
  minVisibleMs?: number
}) {
  const [visible, setVisible] = useState(false)
  const shownAtRef = useRef<number | null>(null)
  const hideTimerRef = useRef(0)

  useEffect(() => {
    window.clearTimeout(hideTimerRef.current)
    hideTimerRef.current = 0

    if (active) {
      if (visible) return
      const showTimer = window.setTimeout(() => {
        shownAtRef.current = Date.now()
        setVisible(true)
      }, delayMs)
      return () => window.clearTimeout(showTimer)
    }

    if (!visible) {
      shownAtRef.current = null
      return
    }

    const remain = remainingMinVisibleMs(shownAtRef.current, Date.now(), minVisibleMs)
    hideTimerRef.current = window.setTimeout(() => {
      hideTimerRef.current = 0
      shownAtRef.current = null
      setVisible(false)
    }, remain)
    return () => window.clearTimeout(hideTimerRef.current)
  }, [active, delayMs, minVisibleMs, visible])

  if (!visible) {
    return (
      <div className="delayed-loading" aria-hidden="true">
        <div className="delayed-loading-reserve">{children}</div>
      </div>
    )
  }

  return (
    <div className="delayed-loading is-visible" data-loading-visible="true">
      {children}
    </div>
  )
}

export function DelayedLoadingHold({ children }: { children: ReactNode }) {
  return <DelayedLoading active>{children}</DelayedLoading>
}
