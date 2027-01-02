'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import {
  overlayBlocksFloatingBack,
  readFloatingBackPreviousPath,
  resolveFloatingBackAction,
  shouldShowFloatingBack,
} from '@/lib/floating-back'
import { LOOKBOOK_QUERY_EVENT, readLookbookQuery } from '@/lib/lookbook-filters'
import { requestRouteProgress } from '@/lib/route-progress'

const PATH_EVENT = 'lr-back-breadcrumb-path'

function subscribeNoop() {
  return () => undefined
}

function useIsClient() {
  return useSyncExternalStore(subscribeNoop, () => true, () => false)
}

function subscribePreviousPath(onStoreChange: () => void) {
  window.addEventListener(PATH_EVENT, onStoreChange)
  return () => window.removeEventListener(PATH_EVENT, onStoreChange)
}

function subscribeLookbookQuery(onStoreChange: () => void) {
  window.addEventListener(LOOKBOOK_QUERY_EVENT, onStoreChange)
  return () => window.removeEventListener(LOOKBOOK_QUERY_EVENT, onStoreChange)
}

function subscribeOverlay(onStoreChange: () => void) {
  const observer = new MutationObserver(onStoreChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
    childList: true,
    subtree: true,
  })
  return () => observer.disconnect()
}

export function FloatingBack() {
  const pathname = usePathname()
  const router = useRouter()
  const isClient = useIsClient()
  const [overlayOpen, setOverlayOpen] = useState(false)

  const previousPath = useSyncExternalStore(
    subscribePreviousPath,
    () =>
      readFloatingBackPreviousPath(
        window.sessionStorage,
        pathname,
        document.referrer,
        window.location.origin,
      ),
    () => null,
  )
  const lookbookQuery = useSyncExternalStore(
    subscribeLookbookQuery,
    () => readLookbookQuery(window.sessionStorage),
    () => '',
  )

  useEffect(() => {
    const update = () => setOverlayOpen(overlayBlocksFloatingBack(document))
    update()
    return subscribeOverlay(update)
  }, [pathname])

  if (!isClient || !shouldShowFloatingBack(pathname)) return null

  const visible = !overlayOpen

  function goBack() {
    const action = resolveFloatingBackAction({
      pathname,
      previousPath,
      historyLength: window.history.length,
      lookbookQuery,
    })
    requestRouteProgress()
    if (action.type === 'history') {
      router.back()
      return
    }
    router.push(action.href)
  }

  return createPortal(
    <button
      className={`floating-back${visible ? ' is-visible' : ''}`}
      style={{ viewTransitionName: 'floating-back' }}
      type="button"
      aria-label="Go back"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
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
    </button>,
    document.body,
  )
}
