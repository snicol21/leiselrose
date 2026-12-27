'use client'

import { useEffect } from 'react'
import {
  registerLeiselroseServiceWorker,
  shouldRegisterServiceWorker,
} from '@/lib/pwa-service-worker'

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (
      !shouldRegisterServiceWorker(
        typeof navigator !== 'undefined' && 'serviceWorker' in navigator,
        process.env.NODE_ENV,
      )
    ) {
      return
    }
    void registerLeiselroseServiceWorker()
  }, [])

  return null
}
