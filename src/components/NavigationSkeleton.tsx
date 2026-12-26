'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  DetailRouteSkeleton,
  HomePageSkeleton,
  LoginPageSkeleton,
  LookbookPageSkeleton,
  MyNailsPageSkeleton,
  ReceiptRouteSkeleton,
  StudioActivityPageSkeleton,
  StudioAdminsPageSkeleton,
  StudioAppointmentsPageSkeleton,
  StudioClientHistorySkeleton,
  StudioClientsPageSkeleton,
  StudioHomeSkeleton,
  StudioSetEditorSkeleton,
  StudioSetsPageSkeleton,
  StudioSmsPageSkeleton,
} from '@/components/RouteSkeletons'
import { Skeleton, SkeletonScreen } from '@/components/Skeleton'
import { routeKey, shouldStartRouteProgress } from '@/lib/route-progress'
import { skeletonKindForPath, type RouteSkeletonKind } from '@/lib/route-skeleton'

function SkeletonForKind({ kind }: { kind: RouteSkeletonKind }) {
  switch (kind) {
    case 'home':
      return <HomePageSkeleton />
    case 'lookbook':
      return <LookbookPageSkeleton />
    case 'detail':
      return <DetailRouteSkeleton />
    case 'receipt':
      return <ReceiptRouteSkeleton />
    case 'my-nails':
      return <MyNailsPageSkeleton />
    case 'login':
      return <LoginPageSkeleton />
    case 'studio-home':
      return <StudioHomeSkeleton />
    case 'studio-sets':
      return <StudioSetsPageSkeleton />
    case 'studio-set-editor':
      return <StudioSetEditorSkeleton />
    case 'studio-clients':
      return <StudioClientsPageSkeleton />
    case 'studio-client-history':
      return <StudioClientHistorySkeleton />
    case 'studio-activity':
      return <StudioActivityPageSkeleton />
    case 'studio-appointments':
      return <StudioAppointmentsPageSkeleton />
    case 'studio-admins':
      return <StudioAdminsPageSkeleton />
    case 'studio-sms':
      return <StudioSmsPageSkeleton />
    default:
      return (
        <SkeletonScreen label="Loading page">
          <Skeleton className="skeleton-title" />
          <Skeleton className="skeleton-line" />
        </SkeletonScreen>
      )
  }
}

function pendingHost(pathname: string) {
  if (pathname.startsWith('/studio')) {
    return document.querySelector('.studio-shell') ?? document.querySelector('.site-main')
  }
  return document.querySelector('.site-main')
}

function clearPendingClass() {
  document.querySelector('.site-main')?.classList.remove('is-route-pending')
  document.querySelector('.studio-shell')?.classList.remove('is-route-pending')
}

export function NavigationSkeleton() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const committedKey = routeKey(pathname, searchParams.toString())
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  const [host, setHost] = useState<Element | null>(null)
  const [seenKey, setSeenKey] = useState(committedKey)

  if (committedKey !== seenKey) {
    setSeenKey(committedKey)
    setPendingPath(null)
    setHost(null)
  }

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const node = event.target
      if (!(node instanceof Element)) return
      const anchor = node.closest('a')
      if (!anchor) return
      if (
        !shouldStartRouteProgress({
          href: anchor.getAttribute('href'),
          currentUrl: window.location.href,
          origin: window.location.origin,
          button: event.button,
          metaKey: event.metaKey,
          ctrlKey: event.ctrlKey,
          shiftKey: event.shiftKey,
          altKey: event.altKey,
          defaultPrevented: event.defaultPrevented,
          target: anchor.getAttribute('target'),
          download: anchor.hasAttribute('download'),
        })
      ) {
        return
      }
      const href = anchor.getAttribute('href')
      if (!href) return
      const next = new URL(href, window.location.origin)
      const nextHost = pendingHost(next.pathname)
      nextHost?.classList.add('is-route-pending')
      setHost(nextHost)
      setPendingPath(next.pathname)
    }

    const onPopState = () => {
      const nextHost = pendingHost(window.location.pathname)
      nextHost?.classList.add('is-route-pending')
      setHost(nextHost)
      setPendingPath(window.location.pathname)
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onPopState)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onPopState)
    }
  }, [])

  useEffect(() => {
    if (!pendingPath) clearPendingClass()
  }, [pendingPath])

  if (!pendingPath || !host) return null

  return createPortal(
    <div className="route-pending-skeleton">
      <SkeletonForKind kind={skeletonKindForPath(pendingPath)} />
    </div>,
    host,
  )
}
