'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { startRoutePaintRecovery } from '@/lib/route-paint-recovery'

export function RoutePaintRecovery() {
  const pathname = usePathname()

  useEffect(() => {
    const handle = startRoutePaintRecovery()
    return () => handle.cancel()
  }, [pathname])

  useEffect(() => {
    const onResume = () => {
      if (document.visibilityState !== 'visible') return
      startRoutePaintRecovery()
    }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) startRoutePaintRecovery()
    }
    document.addEventListener('visibilitychange', onResume)
    window.addEventListener('pageshow', onPageShow as EventListener)
    return () => {
      document.removeEventListener('visibilitychange', onResume)
      window.removeEventListener('pageshow', onPageShow as EventListener)
    }
  }, [])

  return null
}
