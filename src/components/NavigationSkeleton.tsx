'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AboutPageSkeleton,
  DetailRouteSkeleton,
  HomePageSkeleton,
  InvitePageSkeleton,
  LegalPageSkeleton,
  LoginPageSkeleton,
  LookbookPageSkeleton,
  MyNailsPageSkeleton,
  ReceiptRouteSkeleton,
  ReferPageSkeleton,
  StudioActivityPageSkeleton,
  StudioAdminsPageSkeleton,
  StudioAppointmentsPageSkeleton,
  StudioClientHistorySkeleton,
  StudioClientsPageSkeleton,
  StudioEarningsPageSkeleton,
  StudioHomeSkeleton,
  StudioSetEditorSkeleton,
  StudioSetsPageSkeleton,
  StudioSmsPageSkeleton,
  StudioSmsTestPageSkeleton,
} from '@/components/RouteSkeletons'
import { Skeleton, SkeletonScreen } from '@/components/Skeleton'
import '@/app/(frontend)/about/about.css'
import '@/app/(frontend)/legal/legal.css'
import '@/app/(frontend)/studio-sms.css'
import '@/app/(frontend)/studio-track-c.css'
import '@/components/public-ux.css'
import '@/components/rose-draw.css'
import '@/components/section-head.css'
import '@/components/StudioSetsBrowser.module.css'
import {
  NAVIGATION_SKELETON_MIN_VISIBLE_MS,
  NAVIGATION_SKELETON_SHOW_DELAY_MS,
  isRouteDestinationReady,
  navigationSkeletonRecoverMs,
  shouldClearCommittedNavigationSkeleton,
} from '@/lib/navigation-skeleton'
import { isSameDocumentHashChange, resolveClickedUrl, routeKey, shouldStartRouteProgress } from '@/lib/route-progress'
import { remainingMinVisibleMs } from '@/lib/delayed-loading'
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
    case 'invite':
      return <InvitePageSkeleton />
    case 'about':
      return <AboutPageSkeleton />
    case 'refer':
      return <ReferPageSkeleton />
    case 'legal':
      return <LegalPageSkeleton />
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
    case 'studio-sms-test':
      return <StudioSmsTestPageSkeleton />
    case 'studio-earnings':
      return <StudioEarningsPageSkeleton />
    default:
      return (
        <SkeletonScreen label="Loading page">
          <Skeleton className="skeleton-title" />
          <Skeleton className="skeleton-line" />
        </SkeletonScreen>
      )
  }
}

function pendingHost() {
  return document.querySelector('.site-main')
}

function clearPendingClass() {
  document.querySelector('.site-main')?.classList.remove('is-route-pending')
  document.querySelector('.studio-shell')?.classList.remove('is-route-pending')
}

function currentHref() {
  return window.location.href
}

export function NavigationSkeleton() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const committedKey = routeKey(pathname, searchParams.toString())
  const [pendingPath, setPendingPath] = useState<string | null>(null)
  const [host, setHost] = useState<Element | null>(null)
  const [seenKey, setSeenKey] = useState(committedKey)
  const showTimerRef = useRef(0)
  const recoverTimerRef = useRef(0)
  const watchTimerRef = useRef(0)
  const lastHrefRef = useRef('')
  const pendingPathRef = useRef<string | null>(null)
  const originPathRef = useRef('')
  const shownAtRef = useRef<number | null>(null)
  const minHoldTimerRef = useRef(0)

  if (committedKey !== seenKey) {
    setSeenKey(committedKey)
  }

  useEffect(() => {
    function clearTimers() {
      window.clearTimeout(showTimerRef.current)
      window.clearTimeout(recoverTimerRef.current)
      window.clearTimeout(watchTimerRef.current)
      window.clearTimeout(minHoldTimerRef.current)
      showTimerRef.current = 0
      recoverTimerRef.current = 0
      watchTimerRef.current = 0
      minHoldTimerRef.current = 0
    }

    function clearPending() {
      const remain = remainingMinVisibleMs(shownAtRef.current, Date.now(), NAVIGATION_SKELETON_MIN_VISIBLE_MS)
      if (remain > 0) {
        window.clearTimeout(minHoldTimerRef.current)
        minHoldTimerRef.current = window.setTimeout(() => {
          minHoldTimerRef.current = 0
          shownAtRef.current = null
          clearPendingClass()
          setPendingPath(null)
          setHost(null)
        }, remain)
        return
      }
      shownAtRef.current = null
      clearPendingClass()
      setPendingPath(null)
      setHost(null)
    }

    function watchCommittedDestination() {
      window.clearTimeout(watchTimerRef.current)
      watchTimerRef.current = window.setTimeout(() => {
        watchTimerRef.current = 0
        if (
          shouldClearCommittedNavigationSkeleton({
            pendingPath: pendingPathRef.current,
            currentPathname: window.location.pathname,
            destinationReady: isRouteDestinationReady(document),
            originPathname: originPathRef.current,
            pendingForMs: shownAtRef.current ? Date.now() - shownAtRef.current : 0,
          })
        ) {
          clearTimers()
          clearPending()
          return
        }
        if (pendingPathRef.current) watchCommittedDestination()
      }, 120)
    }

    function destinationReady(nextPath: string) {
      return window.location.pathname === nextPath && isRouteDestinationReady(document)
    }

    function revealPending(nextPath: string) {
      const nextHost = pendingHost()
      originPathRef.current = window.location.pathname
      shownAtRef.current = Date.now()
      setHost(nextHost)
      setPendingPath(nextPath)
      window.clearTimeout(recoverTimerRef.current)
      recoverTimerRef.current = window.setTimeout(() => {
        recoverTimerRef.current = 0
        clearPending()
      }, navigationSkeletonRecoverMs(nextPath))
      watchCommittedDestination()
    }

    function schedulePending(nextPath: string) {
      window.clearTimeout(showTimerRef.current)
      showTimerRef.current = window.setTimeout(() => {
        showTimerRef.current = 0
        if (destinationReady(nextPath)) return
        revealPending(nextPath)
      }, NAVIGATION_SKELETON_SHOW_DELAY_MS)
    }

    const onClick = (event: MouseEvent) => {
      const node = event.target
      if (!(node instanceof Element)) return
      const anchor = node.closest('a')
      if (!anchor) return
      if (anchor.closest('[data-double-tap-media]') && event.detail !== 0) return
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
      const next = resolveClickedUrl(href, window.location.href)
      if (!next) return
      originPathRef.current = window.location.pathname
      schedulePending(next.pathname)
    }

    lastHrefRef.current = currentHref()
    const onPopState = () => {
      const nextHref = currentHref()
      const previousHref = lastHrefRef.current || nextHref
      lastHrefRef.current = nextHref
      if (isSameDocumentHashChange(previousHref, nextHref)) return
      originPathRef.current = new URL(previousHref).pathname
      schedulePending(window.location.pathname)
    }

    const onHashChange = () => {
      lastHrefRef.current = currentHref()
    }

    const onResume = () => {
      if (document.visibilityState !== 'visible') return
      clearTimers()
      clearPending()
    }

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) onResume()
    }

    document.addEventListener('click', onClick, true)
    window.addEventListener('popstate', onPopState)
    window.addEventListener('hashchange', onHashChange)
    document.addEventListener('visibilitychange', onResume)
    window.addEventListener('pageshow', onPageShow as EventListener)
    return () => {
      document.removeEventListener('click', onClick, true)
      window.removeEventListener('popstate', onPopState)
      window.removeEventListener('hashchange', onHashChange)
      document.removeEventListener('visibilitychange', onResume)
      window.removeEventListener('pageshow', onPageShow as EventListener)
      clearTimers()
    }
  }, [])

  useEffect(() => {
    pendingPathRef.current = pendingPath
  }, [pendingPath])

  useEffect(() => {
    lastHrefRef.current = currentHref()
    window.clearTimeout(showTimerRef.current)
    window.clearTimeout(recoverTimerRef.current)
    window.clearTimeout(watchTimerRef.current)
    showTimerRef.current = 0
    recoverTimerRef.current = 0
    watchTimerRef.current = 0
  }, [committedKey])

  useEffect(() => {
    if (!pendingPath) {
      clearPendingClass()
      return
    }

    const watch = window.setInterval(() => {
      if (
        shouldClearCommittedNavigationSkeleton({
          pendingPath,
          currentPathname: window.location.pathname,
          destinationReady: isRouteDestinationReady(document),
          originPathname: originPathRef.current,
          pendingForMs: shownAtRef.current ? Date.now() - shownAtRef.current : 0,
        })
      ) {
        const remain = remainingMinVisibleMs(shownAtRef.current, Date.now(), NAVIGATION_SKELETON_MIN_VISIBLE_MS)
        const finish = () => {
          shownAtRef.current = null
          clearPendingClass()
          setPendingPath(null)
          setHost(null)
        }
        if (remain > 0) {
          window.clearTimeout(minHoldTimerRef.current)
          minHoldTimerRef.current = window.setTimeout(finish, remain)
          return
        }
        finish()
      }
    }, 120)
    const recover = window.setTimeout(() => {
      shownAtRef.current = null
      clearPendingClass()
      setPendingPath(null)
      setHost(null)
    }, navigationSkeletonRecoverMs(pendingPath))

    return () => {
      window.clearInterval(watch)
      window.clearTimeout(recover)
    }
  }, [pendingPath])

  useLayoutEffect(() => {
    if (!pendingPath || !host) return
    host.classList.add('is-route-pending')
  }, [pendingPath, host])

  if (!pendingPath || !host) return null

  return createPortal(
    <div className="route-pending-skeleton">
      {pendingPath.startsWith('/studio') ? (
        <div className="studio-shell">
          <p className="kicker studio-kicker">Studio admin</p>
          <SkeletonForKind kind={skeletonKindForPath(pendingPath)} />
        </div>
      ) : (
        <SkeletonForKind kind={skeletonKindForPath(pendingPath)} />
      )}
    </div>,
    host,
  )
}
