'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { overlayPathAfterNavigation, shouldCloseMenuOnScroll } from '@/lib/menu'
import { handlePrimaryNavClick } from '@/lib/route-scroll'
import { getScrollTop, subscribeActiveScroll } from '@/lib/scroll-root'
import { subscribeScrollThreshold } from '@/lib/scroll-threshold'
import { isStudioPath } from '@/lib/studio-nav'
import { ActionIcon } from './ActionIcon'
import { LeiselRoseLogo } from './Logo'

type HeaderUser = {
  role: 'admin' | 'co_admin' | 'client'
} | null

export function SiteHeaderClient({ user }: { user: HeaderUser }) {
  const pathname = usePathname()
  const headerRef = useRef<HTMLElement>(null)
  const menuScrollStart = useRef(0)
  const [scrolled, setScrolled] = useState(false)
  const [openForPath, setOpenForPath] = useState<string | null>(null)
  const syncedOpenForPath = overlayPathAfterNavigation(openForPath, pathname)
  if (syncedOpenForPath !== openForPath) {
    setOpenForPath(syncedOpenForPath)
  }
  const staff = user?.role === 'admin' || user?.role === 'co_admin'
  const lookbookActive = pathname === '/lookbook' || pathname.startsWith('/lookbook/')
  const nailsActive = pathname === '/my-nails' || pathname.startsWith('/my-nails/')
  const studioActive = isStudioPath(pathname)
  const showMenu = Boolean(user) && !studioActive
  const menuOpen = showMenu && syncedOpenForPath === pathname

  useEffect(() => {
    return subscribeScrollThreshold(12, setScrolled)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    menuScrollStart.current = getScrollTop()
    let ticking = false

    const onScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        ticking = false
        if (shouldCloseMenuOnScroll(menuScrollStart.current, getScrollTop())) {
          setOpenForPath(null)
        }
      })
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenForPath(null)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpenForPath(null)
    }

    const unsubscribeScroll = subscribeActiveScroll(onScroll)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      unsubscribeScroll()
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

  function closeMenu() {
    setOpenForPath(null)
  }

  function onPrimaryNavClick(event: MouseEvent<HTMLAnchorElement>, href: string) {
    closeMenu()
    handlePrimaryNavClick(event, href)
  }

  return (
    <header
      ref={headerRef}
      className={`site-header${scrolled ? ' is-scrolled' : ''}${studioActive ? ' is-studio' : ''}`}
    >
      <div className="site-header-inner">
        <Link
          className="site-header-logo"
          href="/"
          aria-label="Leisel Rose home"
          onClick={(event) => onPrimaryNavClick(event, '/')}
        >
          <LeiselRoseLogo size="nav" />
        </Link>
        <nav className="nav" aria-label="Primary">
          <Link
            className={`nav-link nav-lookbook${lookbookActive ? ' is-active' : ''}`}
            href="/lookbook"
            aria-current={lookbookActive ? 'page' : undefined}
            onClick={(event) => onPrimaryNavClick(event, '/lookbook')}
          >
            Lookbook
          </Link>
          {user ? (
            <Link
              className={`nav-link nav-my-nails${nailsActive ? ' is-active' : ''}`}
              href="/my-nails"
              aria-current={nailsActive ? 'page' : undefined}
              onClick={(event) => onPrimaryNavClick(event, '/my-nails')}
            >
              My nails
            </Link>
          ) : null}
          {staff ? (
            <Link
              className={`nav-link nav-secondary${studioActive ? ' is-active' : ''}`}
              href="/studio"
              aria-current={studioActive ? 'page' : undefined}
              onClick={(event) => onPrimaryNavClick(event, '/studio')}
            >
              Studio
            </Link>
          ) : null}
          {user ? (
            <>
              <form className="nav-signout" action="/api/auth/logout" method="post">
                <button className="nav-link" type="submit" onClick={closeMenu}>
                  Sign out
                </button>
              </form>
              {showMenu ? (
                <button
                  className={`nav-link nav-menu-btn${menuOpen ? ' is-open' : ''}`}
                  type="button"
                  aria-label="Menu"
                  aria-expanded={menuOpen}
                  aria-controls="site-menu"
                  onClick={() => setOpenForPath((current) => (current === pathname ? null : pathname))}
                >
                  <ActionIcon name={menuOpen ? 'close' : 'menu'} />
                </button>
              ) : null}
            </>
          ) : (
            <Link
              className={`nav-link${pathname === '/login' ? ' is-active' : ''}`}
              href="/login"
              aria-current={pathname === '/login' ? 'page' : undefined}
              onClick={(event) => onPrimaryNavClick(event, '/login')}
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
      {showMenu ? (
        <div
          className={`nav-drawer${menuOpen ? ' is-open' : ''}`}
          id="site-menu"
          aria-hidden={!menuOpen}
          inert={!menuOpen ? true : undefined}
        >
          <div className="nav-drawer-inner">
            {staff ? (
              <Link
                className={`nav-link nav-studio${studioActive ? ' is-active' : ''}`}
                href="/studio"
                aria-current={studioActive ? 'page' : undefined}
                onClick={(event) => onPrimaryNavClick(event, '/studio')}
              >
                <span className="nav-studio-dot" aria-hidden="true" />
                Studio
              </Link>
            ) : null}
            <form action="/api/auth/logout" method="post">
              <button className="nav-link" type="submit" onClick={closeMenu}>
                Sign out
              </button>
            </form>
          </div>
        </div>
      ) : null}
    </header>
  )
}
