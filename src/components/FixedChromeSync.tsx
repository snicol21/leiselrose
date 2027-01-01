'use client'

import { useEffect } from 'react'
import {
  fieldRaisesKeyboard,
  keyboardInsetPx,
  recommitFixedChrome,
  shouldIgnoreViewportChromeSync,
  syncFixedChrome,
} from '@/lib/fixed-chrome'

const HEAL_DELAYS_MS = [50, 140, 360, 720]
const KEYBOARD_SESSION_MS = 800

export function FixedChromeSync() {
  useEffect(() => {
    let frame = 0
    let maxHeight = window.innerHeight || 0
    let timers: number[] = []
    let keyboardSession = false
    let sessionTimer = 0

    const currentInset = () =>
      keyboardInsetPx(maxHeight, window.innerHeight || 0, window.visualViewport?.height)

    const rememberHeight = () => {
      if (fieldRaisesKeyboard(document.activeElement)) return
      const height = window.innerHeight || 0
      if (height <= 0) return
      if (!keyboardSession && maxHeight > 0 && Math.abs(height - maxHeight) >= 100) return
      maxHeight = Math.max(maxHeight, height)
    }

    const beginKeyboardSession = () => {
      keyboardSession = true
      if (sessionTimer) window.clearTimeout(sessionTimer)
      sessionTimer = 0
    }

    const endKeyboardSessionSoon = () => {
      if (sessionTimer) window.clearTimeout(sessionTimer)
      sessionTimer = window.setTimeout(() => {
        keyboardSession = false
        sessionTimer = 0
      }, KEYBOARD_SESSION_MS)
    }

    const recommit = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        const fieldFocused = fieldRaisesKeyboard(document.activeElement)
        rememberHeight()
        if (shouldIgnoreViewportChromeSync(fieldFocused, keyboardSession, currentInset())) {
          syncFixedChrome(document, maxHeight, false)
          rememberHeight()
          return
        }
        syncFixedChrome(document, maxHeight, keyboardSession && !fieldFocused)
        rememberHeight()
      })
    }

    const scheduleHeal = () => {
      recommit()
      for (const timer of timers) window.clearTimeout(timer)
      timers = HEAL_DELAYS_MS.map((delay) => window.setTimeout(recommit, delay))
    }

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (keyboardSession) scheduleHeal()
      else recommitFixedChrome(document)
    }

    const onFocusIn = (event: FocusEvent) => {
      if (fieldRaisesKeyboard(event.target)) beginKeyboardSession()
      recommit()
    }

    const onFocusOut = (event: FocusEvent) => {
      if (!fieldRaisesKeyboard(event.target) && !keyboardSession) return
      beginKeyboardSession()
      scheduleHeal()
      endKeyboardSessionSoon()
    }

    const onViewportChange = () => {
      const fieldFocused = fieldRaisesKeyboard(document.activeElement)
      rememberHeight()
      if (shouldIgnoreViewportChromeSync(fieldFocused, keyboardSession, currentInset())) return
      recommit()
    }

    const onPageShow = () => {
      if (keyboardSession) scheduleHeal()
      else recommitFixedChrome(document)
    }

    rememberHeight()
    document.addEventListener('visibilitychange', onVisible)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    window.addEventListener('pageshow', onPageShow)
    window.addEventListener('focus', onViewportChange)
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('orientationchange', onPageShow)
    window.visualViewport?.addEventListener('resize', onViewportChange)

    return () => {
      window.cancelAnimationFrame(frame)
      for (const timer of timers) window.clearTimeout(timer)
      if (sessionTimer) window.clearTimeout(sessionTimer)
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('focus', onViewportChange)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('orientationchange', onPageShow)
      window.visualViewport?.removeEventListener('resize', onViewportChange)
    }
  }, [])

  return <div className="fixed-chrome-heal" aria-hidden="true" />
}
