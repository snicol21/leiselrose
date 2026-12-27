'use client'

import { useEffect } from 'react'
import { legalSectionIdFromHash, scrollToLegalSection } from '@/lib/legal-hash'

function scrollToLegalHash() {
  const id = legalSectionIdFromHash(window.location.hash)
  if (!id) return
  scrollToLegalSection(id)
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
