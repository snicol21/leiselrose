'use client'

import { useRef } from 'react'
import { useServerInsertedHTML } from 'next/navigation'
import { PWA_SPLASH_CRITICAL_CSS, PWA_SPLASH_SCRIPT } from '@/lib/pwa-splash'

export function PwaSplashScript() {
  const inserted = useRef(false)

  useServerInsertedHTML(() => {
    if (inserted.current) return null
    inserted.current = true
    return (
      <>
        <style id="lr-pwa-splash-css" dangerouslySetInnerHTML={{ __html: PWA_SPLASH_CRITICAL_CSS }} />
        <link
          rel="preload"
          as="image"
          href="/brand/leisel-rose-wordmark.png"
          fetchPriority="high"
        />
        <script id="lr-pwa-splash" dangerouslySetInnerHTML={{ __html: PWA_SPLASH_SCRIPT }} />
      </>
    )
  })
  return null
}
