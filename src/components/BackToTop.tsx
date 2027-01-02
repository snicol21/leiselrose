'use client'

import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { BACK_TO_TOP_THRESHOLD, prefersReducedMotion } from '@/lib/back-to-top'
import { scrollActiveRootTo } from '@/lib/scroll-root'
import { BackToTopRing } from '@/components/BackToTopRing'

function subscribeNoop() {
  return () => undefined
}

function useIsClient() {
  return useSyncExternalStore(subscribeNoop, () => true, () => false)
}

function subscribeFab(onStoreChange: () => void) {
  const notify = () => onStoreChange()
  window.addEventListener('scroll', notify, { passive: true })
  window.addEventListener('resize', notify)
  window.addEventListener('popstate', notify)
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-fab-hold'] })
  return () => {
    window.removeEventListener('scroll', notify)
    window.removeEventListener('resize', notify)
    window.removeEventListener('popstate', notify)
    observer.disconnect()
  }
}

function fabIsVisible() {
  if (document.documentElement.dataset.fabHold === '1') return true
  return window.scrollY > BACK_TO_TOP_THRESHOLD
}

export function BackToTop() {
  const isClient = useIsClient()
  const visible = useSyncExternalStore(subscribeFab, fabIsVisible, () => false)

  function scrollToTop() {
    const reduced = prefersReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)'))
    scrollActiveRootTo(0, reduced ? 'auto' : 'smooth')
  }

  if (!isClient) return null

  return createPortal(
    <button
      className={`back-to-top${visible ? ' is-visible' : ''}`}
      style={{ viewTransitionName: 'scroll-top-fab', opacity: visible ? 1 : 0 }}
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
