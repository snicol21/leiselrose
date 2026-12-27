'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useMemo, useSyncExternalStore } from 'react'
import {
  applyLookbookReturnHref,
  backBreadcrumbForPath,
  canUseHistoryBack,
  previousPathFor,
  shouldShowBackBreadcrumb,
} from '@/lib/back-breadcrumb'
import { LOOKBOOK_QUERY_EVENT, lookbookListHref, readLookbookQuery } from '@/lib/lookbook-filters'
import { requestRouteProgress } from '@/lib/route-progress'
import './back-breadcrumb.css'

const PATH_EVENT = 'lr-back-breadcrumb-path'

function subscribePreviousPath(onStoreChange: () => void) {
  window.addEventListener(PATH_EVENT, onStoreChange)
  return () => window.removeEventListener(PATH_EVENT, onStoreChange)
}

function getServerPreviousPath() {
  return null
}

function subscribeLookbookQuery(onStoreChange: () => void) {
  window.addEventListener(LOOKBOOK_QUERY_EVENT, onStoreChange)
  return () => window.removeEventListener(LOOKBOOK_QUERY_EVENT, onStoreChange)
}

export function BackBreadcrumbBar({
  currentLabel,
  fallbackHref,
  lookbookQuery = '',
}: {
  currentLabel?: string
  fallbackHref?: string
  lookbookQuery?: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const previousPath = useSyncExternalStore(
    subscribePreviousPath,
    () => previousPathFor(window.sessionStorage, pathname, document.referrer, window.location.origin),
    getServerPreviousPath,
  )
  const savedLookbookQuery = useSyncExternalStore(
    subscribeLookbookQuery,
    () => readLookbookQuery(window.sessionStorage) || lookbookQuery,
    () => lookbookQuery,
  )

  const model = useMemo(() => {
    const next = backBreadcrumbForPath(pathname, currentLabel, previousPath)
    return next ? applyLookbookReturnHref(next, pathname, savedLookbookQuery) : null
  }, [pathname, currentLabel, previousPath, savedLookbookQuery])

  if (!shouldShowBackBreadcrumb(pathname) || !model) return null

  const lookbookFallback = pathname.startsWith('/lookbook/')
    ? lookbookListHref(savedLookbookQuery)
    : null
  const resolvedFallback = lookbookFallback || fallbackHref || model.fallbackHref

  function goBack() {
    requestRouteProgress()
    if (
      canUseHistoryBack({
        referrer: document.referrer,
        origin: window.location.origin,
        historyLength: window.history.length,
      })
    ) {
      router.back()
      return
    }
    router.push(resolvedFallback)
  }

  return (
    <nav className="back-breadcrumb-bar" aria-label="Back and breadcrumbs">
      <button className="back-breadcrumb-back" type="button" onClick={goBack} aria-label="Back">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <path
            d="M18.5 12H5.5M11 6.5 5.5 12 11 17.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Back
      </button>
      <ol className="back-breadcrumb-trail">
        {model.crumbs.map((crumb, index) => {
          const last = index === model.crumbs.length - 1
          return (
            <li key={`${crumb.label}-${index}`} className={last ? 'back-breadcrumb-current' : undefined}>
              {index > 0 ? (
                <span className="back-breadcrumb-sep" aria-hidden="true">
                  /
                </span>
              ) : null}
              {crumb.href && !last ? (
                <Link href={crumb.href}>{crumb.label}</Link>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{crumb.label}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
