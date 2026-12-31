'use client'

import { useEffect } from 'react'
import { fieldRaisesKeyboard, syncFixedChrome } from '@/lib/fixed-chrome'

const HEAL_DELAYS_MS = [50, 140, 360, 720]

export function FixedChromeSync() {
  useEffect(() => {
    let frame = 0
    let maxHeight = window.innerHeight || 0
    let timers: number[] = []

    const rememberHeight = () => {
      if (fieldRaisesKeyboard(document.activeElement)) return
      maxHeight = Math.max(maxHeight, window.innerHeight || 0)
    }

    const recommit = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        rememberHeight()
        syncFixedChrome(document, maxHeight)
        rememberHeight()
      })
    }

    const scheduleHeal = () => {
      recommit()
      for (const timer of timers) window.clearTimeout(timer)
      timers = HEAL_DELAYS_MS.map((delay) => window.setTimeout(recommit, delay))
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') scheduleHeal()
    }

    const onFocusOut = () => {
      scheduleHeal()
    }

    rememberHeight()
    document.addEventListener('visibilitychange', onVisible)
    document.addEventListener('focusin', recommit)
    document.addEventListener('focusout', onFocusOut)
    window.addEventListener('pageshow', scheduleHeal)
    window.addEventListener('focus', recommit)
    window.addEventListener('resize', recommit)
    window.addEventListener('orientationchange', scheduleHeal)
    window.visualViewport?.addEventListener('resize', recommit)
    window.visualViewport?.addEventListener('scroll', recommit)

    return () => {
      window.cancelAnimationFrame(frame)
      for (const timer of timers) window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('focusin', recommit)
      document.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('pageshow', scheduleHeal)
      window.removeEventListener('focus', recommit)
      window.removeEventListener('resize', recommit)
      window.removeEventListener('orientationchange', scheduleHeal)
      window.visualViewport?.removeEventListener('resize', recommit)
      window.visualViewport?.removeEventListener('scroll', recommit)
    }
  }, [])

  return <div className="fixed-chrome-heal" aria-hidden="true" />
}
