'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import {
  parentRouteForPath,
  readNavStack,
  recordNavPop,
  recordNavPush,
  resolveBackTarget,
  sanitizeNavStack,
  shouldShowFloatingBack,
  writeNavStack,
} from '@/lib/floating-back'
import { requestRouteProgress } from '@/lib/route-progress'

function subscribeNoop() {
  return () => undefined
}

function useIsClient() {
  return useSyncExternalStore(subscribeNoop, () => true, () => false)
}

export function FloatingBackButton() {
  const pathname = usePathname()
  const router = useRouter()
  const isClient = useIsClient()
  const visible = shouldShowFloatingBack(pathname)
  const pathRef = useRef(pathname)
  const stackRef = useRef<string[]>([])
  const skipPushRef = useRef(false)
  const pendingPopRef = useRef(false)
  const navigatingRef = useRef(false)
  const unlockTimer = useRef(0)

  useEffect(() => {
    stackRef.current = sanitizeNavStack(readNavStack(window.sessionStorage), pathRef.current)
  }, [])

  useEffect(() => {
    const onPop = () => {
      pendingPopRef.current = true
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  useEffect(() => {
    const previous = pathRef.current
    navigatingRef.current = false
    window.clearTimeout(unlockTimer.current)
    if (previous === pathname) {
      stackRef.current = sanitizeNavStack(stackRef.current, pathname)
      writeNavStack(window.sessionStorage, stackRef.current)
      return
    }

    if (pendingPopRef.current) {
      pendingPopRef.current = false
      stackRef.current = recordNavPop(stackRef.current, pathname)
    } else if (skipPushRef.current) {
      skipPushRef.current = false
      stackRef.current = sanitizeNavStack(stackRef.current, pathname)
    } else {
      stackRef.current = recordNavPush(stackRef.current, previous)
    }

    pathRef.current = pathname
    writeNavStack(window.sessionStorage, stackRef.current)
  }, [pathname])

  useEffect(() => {
    return () => window.clearTimeout(unlockTimer.current)
  }, [])

  function goBack() {
    if (navigatingRef.current) return
    navigatingRef.current = true
    requestRouteProgress()

    const stack = sanitizeNavStack(
      stackRef.current.length ? stackRef.current : readNavStack(window.sessionStorage),
      pathname,
    )
    const target = resolveBackTarget(stack, pathname)
    const fallback = parentRouteForPath(pathname)
    const nextPath = target === pathname ? fallback : target

    skipPushRef.current = true
    stackRef.current = sanitizeNavStack(stack, nextPath)
    writeNavStack(window.sessionStorage, stackRef.current)
    router.replace(nextPath)

    unlockTimer.current = window.setTimeout(() => {
      navigatingRef.current = false
    }, 1200)
  }

  if (!visible || !isClient) return null

  return (
    <button
      className="floating-back is-visible"
      type="button"
      aria-label="Back"
      onClick={goBack}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path
          d="M18.5 12H5.5M11 6.5 5.5 12 11 17.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  )
}
