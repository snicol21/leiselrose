'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useId, useRef, useState } from 'react'
import { useDialogFocus } from '@/components/useDialogFocus'
import { useOverlayScrollLock } from '@/components/useOverlayScrollLock'
import { usePresence } from '@/components/usePresence'
import { overlayPathAfterNavigation } from '@/lib/menu'
import { handlePrimaryNavClick } from '@/lib/route-scroll'
import { presenceClassName, SURFACE_TRANSITION_MS } from '@/lib/surface-transition'
import { STUDIO_ACTIVITY_SEEN_EVENT } from '@/lib/studio-activity-events'
import {
  STUDIO_MOBILE_ACCOUNT_LINKS,
  STUDIO_MOBILE_MORE_LINKS,
  STUDIO_MOBILE_PRIMARY_LINKS,
  STUDIO_NAV_LINKS,
  isStudioMorePath,
  isStudioNavLinkActive,
  isStudioPath,
  type StudioNavLink,
} from '@/lib/studio-nav'

const MOBILE_STUDIO_NAV = '(max-width: 759px)'

function StudioNavItem({
  link,
  pathname,
  unreadCount,
  onNavigate,
}: {
  link: StudioNavLink
  pathname: string
  unreadCount: number
  onNavigate?: () => void
}) {
  const active = isStudioNavLinkActive(pathname, link.href)
  const showBadge = link.href === '/studio/activity' && unreadCount > 0
  return (
    <Link
      href={link.href}
      className={`studio-nav-link${active ? ' is-active' : ''}`}
      aria-current={active ? 'page' : undefined}
      onClick={(event) => {
        handlePrimaryNavClick(event, link.href)
        onNavigate?.()
      }}
    >
      <span className="studio-nav-label">
        {link.label}
        {showBadge ? (
          <span className="studio-nav-dot" aria-label={`${unreadCount} unread activity items`} />
        ) : null}
      </span>
    </Link>
  )
}

export function StudioNav() {
  const pathname = usePathname()
  const [unreadCount, setUnreadCount] = useState(0)
  const [moreOpenForPath, setMoreOpenForPath] = useState<string | null>(null)
  const syncedMoreOpenForPath = overlayPathAfterNavigation(moreOpenForPath, pathname)
  if (syncedMoreOpenForPath !== moreOpenForPath) {
    setMoreOpenForPath(syncedMoreOpenForPath)
  }
  const onStudio = isStudioPath(pathname)
  const moreOpen = syncedMoreOpenForPath === pathname
  const { mounted: moreMounted, exiting: moreExiting } = usePresence(
    moreOpen,
    onStudio ? SURFACE_TRANSITION_MS : 0,
  )
  const moreActive = isStudioMorePath(pathname)
  const moreSheetId = useId()
  const moreTitleId = useId()
  const firstMoreLinkRef = useRef<HTMLAnchorElement>(null)
  const moreSheetRef = useRef<HTMLDivElement>(null)

  useDialogFocus(moreOpen, firstMoreLinkRef, moreSheetRef)
  useOverlayScrollLock(moreOpen)

  useEffect(() => {
    if (!onStudio) return
    let cancelled = false

    async function loadUnread() {
      try {
        const response = await fetch('/api/studio/activity?filter=all&page=1&limit=1')
        if (!response.ok) return
        const body = (await response.json()) as { unreadCount?: number }
        if (!cancelled) setUnreadCount(Number(body.unreadCount) || 0)
      } catch {
        if (!cancelled) setUnreadCount(0)
      }
    }

    void loadUnread()

    const onSeen = (event: Event) => {
      const detail = (event as CustomEvent<{ unreadCount?: number }>).detail
      setUnreadCount(typeof detail?.unreadCount === 'number' ? Math.max(0, detail.unreadCount) : 0)
    }
    window.addEventListener(STUDIO_ACTIVITY_SEEN_EVENT, onSeen)
    return () => {
      cancelled = true
      window.removeEventListener(STUDIO_ACTIVITY_SEEN_EVENT, onSeen)
    }
  }, [onStudio, pathname])

  useEffect(() => {
    if (!onStudio) {
      document.body.classList.remove('has-studio-nav')
      return
    }
    document.body.classList.add('has-studio-nav')
    return () => {
      document.body.classList.remove('has-studio-nav')
    }
  }, [onStudio])

  useEffect(() => {
    if (!moreOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMoreOpenForPath(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  useEffect(() => {
    const media = window.matchMedia(MOBILE_STUDIO_NAV)
    const onChange = () => {
      if (!media.matches) setMoreOpenForPath(null)
    }
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  function closeMore() {
    setMoreOpenForPath(null)
  }

  if (!onStudio) return null

  return (
    <>
      {moreMounted ? (
        <div className={presenceClassName('studio-more', moreOpen, moreExiting)} inert={moreExiting || undefined}>
          <button
            className="studio-more-backdrop"
            type="button"
            aria-label="Dismiss more menu"
            onClick={closeMore}
          />
          <div
            ref={moreSheetRef}
            className="studio-more-sheet"
            id={moreSheetId}
            role="dialog"
            aria-modal="true"
            aria-labelledby={moreTitleId}
          >
            <p className="studio-more-title" id={moreTitleId}>
              More
            </p>
            <div className="studio-more-links">
              {STUDIO_MOBILE_MORE_LINKS.map((link, index) => {
                const active = isStudioNavLinkActive(pathname, link.href)
                const showBadge = link.href === '/studio/activity' && unreadCount > 0
                return (
                  <Link
                    key={link.href}
                    ref={index === 0 ? firstMoreLinkRef : undefined}
                    href={link.href}
                    className={`studio-more-link${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                    onClick={(event) => {
                      handlePrimaryNavClick(event, link.href)
                      closeMore()
                    }}
                  >
                    <span>{link.label}</span>
                    {showBadge ? (
                      <span className="studio-nav-dot" aria-label={`${unreadCount} unread activity items`} />
                    ) : null}
                  </Link>
                )
              })}
              {STUDIO_MOBILE_ACCOUNT_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="studio-more-link"
                  onClick={(event) => {
                    handlePrimaryNavClick(event, link.href)
                    closeMore()
                  }}
                >
                  <span>{link.label}</span>
                </Link>
              ))}
              <form action="/api/auth/logout" method="post">
                <button className="studio-more-link studio-more-signout" type="submit" onClick={closeMore}>
                  Sign out
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
      <nav className="studio-nav" aria-label="Studio">
        <div className="studio-nav-links studio-nav-links-desktop">
          {STUDIO_NAV_LINKS.map((link) => (
            <StudioNavItem
              key={link.href}
              link={link}
              pathname={pathname}
              unreadCount={unreadCount}
              onNavigate={closeMore}
            />
          ))}
        </div>
        <div className="studio-nav-links studio-nav-links-mobile">
          {STUDIO_MOBILE_PRIMARY_LINKS.map((link) => (
            <StudioNavItem
              key={link.href}
              link={link}
              pathname={pathname}
              unreadCount={unreadCount}
              onNavigate={closeMore}
            />
          ))}
          <button
            className={`studio-nav-link studio-nav-more${moreActive ? ' is-active' : ''}${moreOpen ? ' is-open' : ''}`}
            type="button"
            aria-expanded={moreOpen}
            aria-controls={moreSheetId}
            aria-haspopup="dialog"
            aria-current={moreActive ? 'page' : undefined}
            onClick={() => setMoreOpenForPath((openForPath) => (openForPath === pathname ? null : pathname))}
          >
            <span className="studio-nav-label">
              More
              {unreadCount > 0 ? (
                <span className="studio-nav-dot" aria-label={`${unreadCount} unread activity items`} />
              ) : null}
            </span>
          </button>
        </div>
      </nav>
    </>
  )
}
