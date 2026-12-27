'use client'

import { useEffect } from 'react'
import {
  jumpToLegalSection,
  legalSectionIdFromHash,
  legalSectionIdFromHref,
  scrollToLegalSection,
} from '@/lib/legal-hash'

function scrollToLegalHash() {
  const id = legalSectionIdFromHash(window.location.hash)
  if (!id) return
  scrollToLegalSection(id)
}

function retryLegalHashScroll() {
  scrollToLegalHash()
  window.requestAnimationFrame(scrollToLegalHash)
  window.setTimeout(scrollToLegalHash, 50)
  window.setTimeout(scrollToLegalHash, 160)
}

export function LegalHashScroll() {
  useEffect(() => {
    const frame = window.requestAnimationFrame(retryLegalHashScroll)
    window.addEventListener('hashchange', retryLegalHashScroll)

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const node = event.target
      if (!(node instanceof Element)) return
      const anchor = node.closest('a')
      if (!anchor) return
      const id = legalSectionIdFromHref(anchor.getAttribute('href'), window.location.href)
      if (!id) return
      event.preventDefault()
      jumpToLegalSection(id)
    }

    document.addEventListener('click', onClick, true)
    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('hashchange', retryLegalHashScroll)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  return null
}
