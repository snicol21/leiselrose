'use client'

import { useEffect } from 'react'
import { readSessionFlag, writeSessionFlag } from '@/lib/rose-draw'

const APP_LAUNCH_SESSION_KEY = 'lr-app-launch'
const APP_LAUNCH_MIN_VISIBLE_MS = 900
const APP_LAUNCH_FADE_MS = 250

function isStandaloneLaunch(): boolean {
  if (typeof window === 'undefined') return false
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    document.documentElement.getAttribute('data-pwa-standalone') === 'true' ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  )
}

function isColdStandaloneLaunch(): boolean {
  if (!isStandaloneLaunch()) return false
  if (readSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)) return false
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  return !nav || nav.type === 'navigate' || nav.type === 'reload'
}

function launchStartedAt(): number {
  const started = (window as Window & { __lrLaunchStarted?: number }).__lrLaunchStarted
  return typeof started === 'number' ? started : Date.now()
}

function hideLaunchOverlay() {
  const root = document.documentElement
  writeSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)
  root.removeAttribute('data-app-launch')
  root.removeAttribute('data-app-launch-wait')
}

function fadeLaunchOverlay() {
  const root = document.documentElement
  const overlay = document.querySelector('.app-launch-loader-boot')
  let hidden = false
  const hide = () => {
    if (hidden) return
    hidden = true
    hideLaunchOverlay()
  }

  root.setAttribute('data-app-launch', 'fade')
  if (overlay) {
    overlay.addEventListener(
      'transitionend',
      (event) => {
        const transition = event as TransitionEvent
        if (transition.target === overlay && transition.propertyName === 'opacity') hide()
      },
      { once: true },
    )
  }
  window.setTimeout(hide, APP_LAUNCH_FADE_MS + 80)
}

export function AppLaunchLoader() {
  useEffect(() => {
    const root = document.documentElement
    if (!isColdStandaloneLaunch()) {
      writeSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)
      root.removeAttribute('data-app-launch')
      root.removeAttribute('data-app-launch-wait')
      return
    }

    root.setAttribute('data-app-launch', '1')
    let finished = false
    let fadeTimer = 0

    const ready = () => {
      if (finished) return
      finished = true
      const remain = Math.max(0, APP_LAUNCH_MIN_VISIBLE_MS - (Date.now() - launchStartedAt()))
      fadeTimer = window.setTimeout(() => {
        fadeLaunchOverlay()
      }, remain)
    }

    if (document.readyState === 'complete') {
      ready()
      return () => window.clearTimeout(fadeTimer)
    }

    window.addEventListener('load', ready, { once: true })
    return () => {
      window.clearTimeout(fadeTimer)
      window.removeEventListener('load', ready)
    }
  }, [])

  return null
}

export function AppLaunchScript() {
  const script = `try{var standalone=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;var seen=sessionStorage.getItem('${APP_LAUNCH_SESSION_KEY}')==='1';if(standalone&&!seen){window.__lrLaunchStarted=Date.now();document.documentElement.setAttribute('data-app-launch','1')}}catch(e){}`
  return <script id="lr-app-launch" dangerouslySetInnerHTML={{ __html: script }} />
}
