'use client'

import { useEffect, useState } from 'react'
import { BACK_TO_TOP_THRESHOLD, prefersReducedMotion } from '@/lib/back-to-top'
import { observeScrollMarker, subscribeScrollThreshold } from '@/lib/scroll-threshold'

export function BackToTop() {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const marker = document.querySelector('[data-scroll-marker="top"]')
    if (marker) return observeScrollMarker(marker, setVisible)
    return subscribeScrollThreshold(BACK_TO_TOP_THRESHOLD, setVisible)
  }, [])

  function scrollToTop() {
    const reduced = prefersReducedMotion(window.matchMedia('(prefers-reduced-motion: reduce)'))
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <button
      className={`back-to-top${visible ? ' is-visible' : ''}`}
      type="button"
      aria-label="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={scrollToTop}
    >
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
    </button>
  )
}
