'use client'

import { useEffect } from 'react'

const LEGAL_HASHES = new Set(['privacy', 'sms', 'terms'])

function scrollToLegalHash() {
  const id = window.location.hash.replace(/^#/, '')
  if (!LEGAL_HASHES.has(id)) return
  const target = document.getElementById(id)
  if (!target) return
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({
    block: 'start',
    behavior: reduceMotion ? 'auto' : 'smooth',
  })
}

export function LegalHashScroll() {
  useEffect(() => {
    const frame = window.requestAnimationFrame(scrollToLegalHash)
    window.addEventListener('hashchange', scrollToLegalHash)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('hashchange', scrollToLegalHash)
    }
  }, [])

  return null
}
