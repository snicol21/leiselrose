'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMemo, useSyncExternalStore } from 'react'
import {
  applyLookbookReturnHref,
  backBreadcrumbForPath,
  previousPathFor,
  resolveBackHref,
  shouldShowBackBreadcrumb,
} from '@/lib/back-breadcrumb'
import { LOOKBOOK_QUERY_EVENT, readLookbookQuery } from '@/lib/lookbook-filters'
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

  const resolvedFallback = resolveBackHref({
    pathname,
    fallbackHref,
    modelFallbackHref: model.fallbackHref,
    lookbookQuery: savedLookbookQuery,
  })

  return (
    <nav className="back-breadcrumb-bar" aria-label="Back and breadcrumbs">
      <Link
        className="back-breadcrumb-back"
        href={resolvedFallback}
        aria-label="Back"
        onClick={() => requestRouteProgress()}
      >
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
      </Link>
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
