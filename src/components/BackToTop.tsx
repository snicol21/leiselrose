'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { BACK_TO_TOP_THRESHOLD, prefersReducedMotion } from '@/lib/back-to-top'
import { subscribeScrollThreshold } from '@/lib/scroll-threshold'
import { scrollActiveRootTo } from '@/lib/scroll-root'
import { BackToTopRing } from '@/components/BackToTopRing'

function subscribeNoop() {
  return () => undefined
}

function useIsClient() {
  return useSyncExternalStore(subscribeNoop, () => true, () => false)
}

export function BackToTop() {
  const [visible, setVisible] = useState(false)
  const isClient = useIsClient()

  useEffect(() => {
    return subscribeScrollThreshold(BACK_TO_TOP_THRESHOLD, (next) => {
      if (document.documentElement.dataset.fabHold === '1') {
        setVisible(true)
        return
      }
      setVisible(next)
    })
  }, [])

  useEffect(() => {
    const syncHold = () => {
      if (document.documentElement.dataset.fabHold === '1') setVisible(true)
    }
    const observer = new MutationObserver(syncHold)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-fab-hold'] })
    return () => observer.disconnect()
  }, [])

  function scrollToTop() {
    const reduced = prefersReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)'))
    scrollActiveRootTo(0, reduced ? 'auto' : 'smooth')
  }

  if (!isClient) return null

  return createPortal(
    <button
      className={`back-to-top${visible ? ' is-visible' : ''}`}
      style={{ viewTransitionName: 'scroll-top-fab' }}
      type="button"
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={scrollToTop}
    >
      <BackToTopRing />
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">
        <path
          d="M12 18.5V5.5M6.5 11 12 5.5 17.5 11"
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
