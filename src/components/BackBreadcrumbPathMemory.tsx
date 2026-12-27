'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { rememberPathVisit } from '@/lib/back-breadcrumb'

export function BackBreadcrumbPathMemory() {
  const pathname = usePathname()

  useEffect(() => {
    rememberPathVisit(window.sessionStorage, pathname)
    window.dispatchEvent(new Event('lr-back-breadcrumb-path'))
  }, [pathname])

  return null
}
