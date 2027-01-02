'use client'

import { useEffect } from 'react'
import {
  CHROME_PIN_VERIFY_PX,
  SCROLL_IDLE_MS,
  chromeLooksUnpinned,
  chromePinnedWithin,
  fieldRaisesKeyboard,
  healIdleUnpinnedChrome,
  keyboardInsetPx,
  recommitFixedChrome,
  shouldHealIdleUnpinnedChrome,
  shouldIgnoreViewportChromeSync,
  shouldRunIdleUnpinnedCheck,
  syncFixedChrome,
} from '@/lib/fixed-chrome'

const HEAL_DELAYS_MS = [50, 140, 360, 720]
const KEYBOARD_SESSION_MS = 800
const PASSIVE_LISTENER = { passive: true } as const

export function FixedChromeSync() {
  useEffect(() => {
    let frame = 0
    let maxHeight = window.innerHeight || 0
    let timers: number[] = []
    let keyboardSession = false
    let sessionTimer = 0
    let touchActive = false
    let scrollActive = false
    let idleTimer = 0
    let idleHealTimers: number[] = []
    const supportsScrollEnd = 'onscrollend' in window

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

    const studioNavPinned = () => {
      const nav = document.querySelector('.studio-nav')
      if (!(nav instanceof HTMLElement)) return true
      return chromePinnedWithin(
        window.innerHeight,
        nav.getBoundingClientRect().bottom,
        CHROME_PIN_VERIFY_PX,
      )
    }

    const clearIdleHealTimers = () => {
      for (const timer of idleHealTimers) window.clearTimeout(timer)
      idleHealTimers = []
    }

    const runIdleUnpinnedHeal = () => {
      const fieldFocused = fieldRaisesKeyboard(document.activeElement)
      if (!shouldRunIdleUnpinnedCheck(fieldFocused, touchActive, scrollActive)) return
      const chromeUnpinned = chromeLooksUnpinned(document)
      if (!shouldHealIdleUnpinnedChrome(fieldFocused, chromeUnpinned)) return
      rememberHeight()
      healIdleUnpinnedChrome(document, maxHeight)
      if (studioNavPinned()) return
      clearIdleHealTimers()
      idleHealTimers = HEAL_DELAYS_MS.map((delay) =>
        window.setTimeout(() => {
          const retryFieldFocused = fieldRaisesKeyboard(document.activeElement)
          if (!shouldRunIdleUnpinnedCheck(retryFieldFocused, touchActive, scrollActive)) return
          const retryUnpinned = chromeLooksUnpinned(document)
          if (!shouldHealIdleUnpinnedChrome(retryFieldFocused, retryUnpinned)) return
          healIdleUnpinnedChrome(document, maxHeight)
        }, delay),
      )
    }

    const scheduleIdleUnpinnedCheck = () => {
      if (idleTimer) window.clearTimeout(idleTimer)
      idleTimer = window.setTimeout(() => {
        idleTimer = 0
        scrollActive = false
        runIdleUnpinnedHeal()
      }, SCROLL_IDLE_MS)
    }

    const onTouchStart = () => {
      touchActive = true
      if (idleTimer) window.clearTimeout(idleTimer)
      idleTimer = 0
    }

    const onTouchEnd = () => {
      touchActive = false
      scheduleIdleUnpinnedCheck()
    }

    const onWindowScroll = () => {
      scrollActive = true
      scheduleIdleUnpinnedCheck()
    }

    const onScrollEnd = () => {
      scrollActive = false
      if (idleTimer) window.clearTimeout(idleTimer)
      idleTimer = 0
      runIdleUnpinnedHeal()
    }

    const onVisualViewportIdle = () => {
      scheduleIdleUnpinnedCheck()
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
    window.addEventListener('touchstart', onTouchStart, PASSIVE_LISTENER)
    window.addEventListener('touchend', onTouchEnd, PASSIVE_LISTENER)
    window.addEventListener('touchcancel', onTouchEnd, PASSIVE_LISTENER)
    window.addEventListener('scroll', onWindowScroll, PASSIVE_LISTENER)
    if (supportsScrollEnd) window.addEventListener('scrollend', onScrollEnd, PASSIVE_LISTENER)
    window.visualViewport?.addEventListener('scroll', onVisualViewportIdle, PASSIVE_LISTENER)
    window.visualViewport?.addEventListener('resize', onVisualViewportIdle, PASSIVE_LISTENER)

    return () => {
      window.cancelAnimationFrame(frame)
      for (const timer of timers) window.clearTimeout(timer)
      if (sessionTimer) window.clearTimeout(sessionTimer)
      if (idleTimer) window.clearTimeout(idleTimer)
      clearIdleHealTimers()
      document.removeEventListener('visibilitychange', onVisible)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      window.removeEventListener('pageshow', onPageShow)
      window.removeEventListener('focus', onViewportChange)
      window.removeEventListener('resize', onViewportChange)
      window.removeEventListener('orientationchange', onPageShow)
      window.visualViewport?.removeEventListener('resize', onViewportChange)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('scroll', onWindowScroll)
      if (supportsScrollEnd) window.removeEventListener('scrollend', onScrollEnd)
      window.visualViewport?.removeEventListener('scroll', onVisualViewportIdle)
      window.visualViewport?.removeEventListener('resize', onVisualViewportIdle)
    }
  }, [])

  return <div className="fixed-chrome-heal" aria-hidden="true" />
}
