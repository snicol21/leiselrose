'use client'

import { useEffect, useState } from 'react'
import { RoseLoader } from './RoseLoader'
import { DelayedLoading } from './DelayedLoading'
import { readSessionFlag, writeSessionFlag } from '@/lib/rose-draw'

const APP_LAUNCH_SESSION_KEY = 'lr-app-launch'

function isColdLaunch(): boolean {
  if (typeof window === 'undefined') return false
  if (readSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)) return false
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    document.documentElement.getAttribute('data-pwa-standalone') === 'true' ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  const firstLoad = !nav || nav.type === 'navigate'
  return standalone || firstLoad
}

export function AppLaunchLoader() {
  const [active, setActive] = useState(false)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      if (!isColdLaunch()) {
        writeSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)
        setActive(false)
        return
      }
      setActive(true)
      const ready = () => {
        writeSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)
        setActive(false)
      }
      if (document.readyState === 'complete') {
        window.setTimeout(ready, 0)
        return
      }
      window.addEventListener('load', ready, { once: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return (
    <DelayedLoading active={active}>
      <div className="app-launch-loader">
        <RoseLoader label="Opening Leisel Rose" />
      </div>
    </DelayedLoading>
  )
}
