'use client'

import { useEffect, useState } from 'react'
import { scrollProgress } from '@/lib/rose-draw'
import { getScrollClientHeight, getScrollHeight, getScrollTop, subscribeActiveScroll } from '@/lib/scroll-root'
import './rose-draw.css'

function readProgress() {
  if (typeof window === 'undefined') return 0
  return scrollProgress(getScrollTop(), getScrollHeight(), getScrollClientHeight())
}

export function BackToTopRing() {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    let ticking = false
    const update = () => {
      ticking = false
      setProgress(readProgress())
    }
    const onScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(update)
    }
    update()
    const unsubscribe = subscribeActiveScroll(onScroll)
    window.addEventListener('resize', onScroll, { passive: true })
    return () => {
      unsubscribe()
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <svg className="back-to-top-ring" viewBox="0 0 44 44" width={44} height={44} aria-hidden="true" focusable="false">
      <circle cx="22" cy="22" r="19" pathLength={1} strokeDashoffset={1 - progress} />
    </svg>
  )
}
