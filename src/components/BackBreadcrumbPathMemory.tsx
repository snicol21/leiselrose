'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { rememberPathVisit } from '@/lib/back-breadcrumb'
import { lookbookBreadcrumbOverrideHref, readLookbookQuery } from '@/lib/lookbook-filters'
import { requestRouteProgress } from '@/lib/route-progress'

export function BackBreadcrumbPathMemory() {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    rememberPathVisit(window.sessionStorage, pathname)
    window.dispatchEvent(new Event('lr-back-breadcrumb-path'))
  }, [pathname])

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return
      const link = target.closest('a')
      if (!link) return
      const nextHref = lookbookBreadcrumbOverrideHref({
        pathname: window.location.pathname,
        linkHref: link.getAttribute('href') || '',
        inBreadcrumbBar: Boolean(link.closest('.back-breadcrumb-bar')),
        savedQuery: readLookbookQuery(window.sessionStorage),
      })
      if (!nextHref) return
      event.preventDefault()
      requestRouteProgress()
      router.push(nextHref)
    }

    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [router])

  return null
}
