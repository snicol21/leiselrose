'use client'

import { useEffect } from 'react'
import { APPLE_STARTUP_SCREENS } from '@/lib/apple-startup-images'
import { readSessionFlag, writeSessionFlag } from '@/lib/rose-draw'

const APP_LAUNCH_SESSION_KEY = 'lr-app-launch'
const APP_LAUNCH_WAIT_MS = 700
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

function finishLaunch() {
  const root = document.documentElement
  root.setAttribute('data-app-launch', 'fade')
  window.setTimeout(() => {
    writeSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)
    root.removeAttribute('data-app-launch')
    root.removeAttribute('data-app-launch-wait')
  }, APP_LAUNCH_FADE_MS)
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
    const waitTimer = window.setTimeout(() => {
      if (!finished && document.readyState !== 'complete') {
        root.setAttribute('data-app-launch-wait', '1')
      }
    }, APP_LAUNCH_WAIT_MS)

    const ready = () => {
      if (finished) return
      finished = true
      window.clearTimeout(waitTimer)
      finishLaunch()
    }

    if (document.readyState === 'complete') {
      ready()
      return () => window.clearTimeout(waitTimer)
    }

    window.addEventListener('load', ready, { once: true })
    return () => {
      window.clearTimeout(waitTimer)
      window.removeEventListener('load', ready)
    }
  }, [])

  return null
}

export function AppLaunchScript() {
  const screens = JSON.stringify(
    APPLE_STARTUP_SCREENS.map((screen) => [
      screen.cssWidth,
      screen.cssHeight,
      screen.pixelRatio,
      screen.file,
    ]),
  )
  const script = `try{var standalone=window.navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;var seen=sessionStorage.getItem('${APP_LAUNCH_SESSION_KEY}')==='1';if(standalone&&!seen){var screens=${screens};var w=Math.round(window.screen.width||window.innerWidth);var h=Math.round(window.screen.height||window.innerHeight);var dpr=Math.round(window.devicePixelRatio||1);var file=screens[0][3];var best=1e9;for(var i=0;i<screens.length;i++){var s=screens[i];if(s[0]===w&&s[1]===h&&s[2]===dpr){file=s[3];best=-1;break}var score=Math.abs(s[0]-w)*4+Math.abs(s[1]-h)+(s[2]===dpr?0:40);if(score<best){best=score;file=s[3]}}document.documentElement.style.setProperty('--app-launch-splash','url(/splash/'+file+')');document.documentElement.setAttribute('data-app-launch','1');var link=document.createElement('link');link.rel='preload';link.as='image';link.href='/splash/'+file;document.head.appendChild(link);var img=document.querySelector('.app-launch-splash');if(img)img.src='/splash/'+file;window.setTimeout(function(){if(document.documentElement.getAttribute('data-app-launch')==='1'&&document.readyState!=='complete'){document.documentElement.setAttribute('data-app-launch-wait','1')}},700)}}catch(e){}`
  return <script id="lr-app-launch" dangerouslySetInnerHTML={{ __html: script }} />
}
