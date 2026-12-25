'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  canGoBackInApp,
  parentRouteForPath,
  readNavStack,
  recordNavPop,
  recordNavPush,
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

  useEffect(() => {
    stackRef.current = readNavStack(window.sessionStorage)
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
    if (previous === pathname) return

    if (pendingPopRef.current) {
      pendingPopRef.current = false
      stackRef.current = recordNavPop(stackRef.current, pathname)
    } else if (skipPushRef.current) {
      skipPushRef.current = false
    } else {
      stackRef.current = recordNavPush(stackRef.current, previous)
    }

    pathRef.current = pathname
    writeNavStack(window.sessionStorage, stackRef.current)
  }, [pathname])

  function goBack() {
    requestRouteProgress()
    if (canGoBackInApp(stackRef.current) || canGoBackInApp(readNavStack(window.sessionStorage))) {
      router.back()
      return
    }
    skipPushRef.current = true
    router.replace(parentRouteForPath(pathname))
  }

  if (!visible || !isClient) return null

  const button = (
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

  return createPortal(button, document.body)
}
