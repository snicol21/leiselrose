'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'
import {
  isLookbookSetPath,
  motionPrefersReduced,
  setCoverTransitionName,
  setReturningCoverSetId,
} from '@/lib/motion'
import { currentScrollEntryKey, readRouteScroll, restoreRouteScroll } from '@/lib/route-scroll'

async function decodeCover(name: string) {
  const frame = document.querySelector(`[data-set-cover="${name}"]`)
  const image = frame?.querySelector('img')
  if (!(image instanceof HTMLImageElement)) return false
  image.loading = 'eager'
  image.decoding = 'sync'
  if (image.decode) {
    try {
      await image.decode()
    } catch {
    }
  }
  return image.complete && image.naturalWidth > 0
}

function restoreReturningChrome() {
  const key = currentScrollEntryKey()
  const top = key ? readRouteScroll(key) : 0
  if (top > 0) restoreRouteScroll(top, { nudge: false })
  if (top > 400) {
    document.documentElement.dataset.fabHold = '1'
    document.querySelector('.back-to-top')?.classList.add('is-visible')
  }
}

function waitForCover(name: string) {
  return new Promise<void>((resolve) => {
    const started = Date.now()
    const tick = () => {
      const named = document.querySelector(`[data-set-cover="${name}"]`)
      if (named) {
        restoreReturningChrome()
        void decodeCover(name).then((painted) => {
          if (painted || Date.now() - started > 700) resolve()
          else window.requestAnimationFrame(tick)
        })
        return
      }
      if (Date.now() - started > 700) {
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
  const fabWasVisibleRef = useRef(false)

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
    const rememberFab = () => {
      if (!isLookbookSetPath(window.location.pathname) && window.scrollY > 400) {
        fabWasVisibleRef.current = true
      }
    }
    rememberFab()
    window.addEventListener('scroll', rememberFab, { passive: true })
    return () => window.removeEventListener('scroll', rememberFab)
  }, [])

  useEffect(() => {
    const onPopState = () => {
      const id = setIdRef.current
      if (!id) return
      if (motionPrefersReduced()) return
      if (typeof document.startViewTransition !== 'function') return
      const nextPath = window.location.pathname
      if (isLookbookSetPath(nextPath)) return
      const name = setCoverTransitionName(id)
      setReturningCoverSetId(id)
      if (fabWasVisibleRef.current) document.documentElement.dataset.fabHold = '1'
      document.documentElement.dataset.coverTransition = 'running'
      const transition = document.startViewTransition(() => waitForCover(name))
      void transition.finished.finally(() => {
        if (document.documentElement.dataset.coverTransition === 'running') {
          delete document.documentElement.dataset.coverTransition
        }
        delete document.documentElement.dataset.fabHold
        fabWasVisibleRef.current = false
        setReturningCoverSetId(null)
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  return null
}
