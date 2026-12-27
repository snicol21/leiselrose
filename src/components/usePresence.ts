'use client'

import { useEffect, useState } from 'react'
import { SURFACE_TRANSITION_MS, prefersReducedMotion, surfaceExitDelayMs } from '@/lib/surface-transition'

export function usePresence(open: boolean, durationMs = SURFACE_TRANSITION_MS) {
  const [mounted, setMounted] = useState(open)
  const [exiting, setExiting] = useState(false)
  const [prevOpen, setPrevOpen] = useState(open)

  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) {
      setMounted(true)
      setExiting(false)
    } else if (surfaceExitDelayMs(prefersReducedMotion(), durationMs) === 0) {
      setMounted(false)
      setExiting(false)
    } else {
      setExiting(true)
    }
  }

  useEffect(() => {
    if (!exiting) return
    const timeout = window.setTimeout(() => {
      setMounted(false)
      setExiting(false)
    }, durationMs)
    return () => window.clearTimeout(timeout)
  }, [durationMs, exiting])

  return { mounted: open || mounted, exiting }
}
