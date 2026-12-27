'use client'

import { useServerInsertedHTML } from 'next/navigation'
import { PWA_SPLASH_SCRIPT } from '@/lib/pwa-splash'

export function PwaSplashScript() {
  useServerInsertedHTML(() => (
    <>
      <link rel="preload" as="image" href="/brand/leisel-rose-wordmark.png" />
      <script id="lr-pwa-splash" dangerouslySetInnerHTML={{ __html: PWA_SPLASH_SCRIPT }} />
    </>
  ))
  return null
}
