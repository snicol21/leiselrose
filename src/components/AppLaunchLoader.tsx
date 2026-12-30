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
        document.documentElement.removeAttribute('data-app-launch')
        setActive(false)
        return
      }
      setActive(true)
      const started = Date.now()
      const ready = () => {
        const wait = Math.max(0, 700 - (Date.now() - started))
        window.setTimeout(() => {
          writeSessionFlag(APP_LAUNCH_SESSION_KEY, window.sessionStorage)
          document.documentElement.removeAttribute('data-app-launch')
          setActive(false)
        }, wait)
      }
      if (document.readyState === 'complete') {
        ready()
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

export function AppLaunchScript() {
  const script =
    "try{if(sessionStorage.getItem('lr-app-launch')!=='1'){window.setTimeout(function(){if(sessionStorage.getItem('lr-app-launch')!=='1'&&document.readyState!=='complete'){document.documentElement.setAttribute('data-app-launch','1')}},300)}}catch(e){}"
  return <script id="lr-app-launch" dangerouslySetInnerHTML={{ __html: script }} />
}
