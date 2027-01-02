'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import { isLookbookSetPath, motionPrefersReduced, setCoverTransitionName } from '@/lib/motion'

function waitForCover(name: string) {
  return new Promise<void>((resolve) => {
    const started = Date.now()
    const tick = () => {
      const named = document.querySelector(`[style*="view-transition-name: ${name}"], [data-set-cover="${name}"]`)
      if (named || Date.now() - started > 420) {
        resolve()
        return
      }
      window.requestAnimationFrame(tick)
    }
    tick()
  })
}

export function SharedCoverHistory() {
  const pathname = usePathname()
  const setIdRef = useRef<string | null>(null)

  useEffect(() => {
    const match = pathname.match(/^\/lookbook\/([^/]+)$/)
    setIdRef.current = match?.[1] ?? setIdRef.current
    if (!isLookbookSetPath(pathname)) {
      const timer = window.setTimeout(() => {
        if (!isLookbookSetPath(window.location.pathname)) setIdRef.current = null
      }, 500)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [pathname])

  useEffect(() => {
    const onPopState = () => {
      const id = setIdRef.current
      if (!id) return
      if (motionPrefersReduced()) return
      if (typeof document.startViewTransition !== 'function') return
      const nextPath = window.location.pathname
      if (isLookbookSetPath(nextPath)) return
      const name = setCoverTransitionName(id)
      document.documentElement.dataset.coverTransition = 'running'
      const transition = document.startViewTransition(() => waitForCover(name))
      void transition.finished.finally(() => {
        if (document.documentElement.dataset.coverTransition === 'running') {
          delete document.documentElement.dataset.coverTransition
        }
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return null
}
