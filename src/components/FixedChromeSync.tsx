'use client'

import { useEffect } from 'react'
import { recommitFixedChrome } from '@/lib/fixed-chrome'

export function FixedChromeSync() {
  useEffect(() => {
    let frame = 0

    const recommit = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => {
        recommitFixedChrome(document)
      })
    }

    const onVisible = () => {
      if (document.visibilityState === 'visible') recommit()
    }

    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('pageshow', recommit)
    window.addEventListener('focus', recommit)
    window.visualViewport?.addEventListener('resize', recommit)

    return () => {
      window.cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('pageshow', recommit)
      window.removeEventListener('focus', recommit)
      window.visualViewport?.removeEventListener('resize', recommit)
    }
  }, [])

  return null
}
