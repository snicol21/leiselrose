'use client'

import { useEffect } from 'react'
import { privacyHashDestination } from '@/lib/legal-policy'

function forwardPrivacyHash() {
  const destination = privacyHashDestination(window.location.hash)
  if (!destination) return
  window.location.replace(destination)
}

export function PrivacyHashRedirect() {
  useEffect(() => {
    forwardPrivacyHash()
    window.addEventListener('hashchange', forwardPrivacyHash)
    return () => {
      window.removeEventListener('hashchange', forwardPrivacyHash)
    }
  }, [])

  return null
}
