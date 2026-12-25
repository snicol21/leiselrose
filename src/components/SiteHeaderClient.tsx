'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { shouldCloseMenuOnScroll } from '@/lib/menu'
import { observeScrollMarker, subscribeScrollThreshold } from '@/lib/scroll-threshold'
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
  const menuOpen = openForPath === pathname
  const staff = user?.role === 'admin' || user?.role === 'co_admin'
  const homeActive = pathname === '/'
  const lookbookActive = pathname === '/lookbook' || pathname.startsWith('/lookbook/')
  const nailsActive = pathname === '/my-nails' || pathname.startsWith('/my-nails/')
  const studioActive = pathname === '/studio' || pathname.startsWith('/studio/')

  useEffect(() => {
    const marker = document.querySelector('[data-scroll-marker="header"]')
    if (marker) return observeScrollMarker(marker, setScrolled)
    return subscribeScrollThreshold(12, setScrolled)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    menuScrollStart.current = window.scrollY
    let ticking = false

    const onScroll = () => {
      if (ticking) return
      ticking = true
      window.requestAnimationFrame(() => {
        ticking = false
        if (shouldCloseMenuOnScroll(menuScrollStart.current, window.scrollY)) {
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

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

  function closeMenu() {
    setOpenForPath(null)
  }

  return (
    <header ref={headerRef} className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="site-header-inner">
        <Link href="/" aria-label="Leisel Rose home">
          <LeiselRoseLogo size="nav" />
        </Link>
        <nav className="nav" aria-label="Primary">
          <Link
            className={`nav-link nav-home${homeActive ? ' is-active' : ''}`}
            href="/"
            aria-label="Home"
            aria-current={homeActive ? 'page' : undefined}
          >
            <ActionIcon name="home" />
          </Link>
          <Link
            className={`nav-link${lookbookActive ? ' is-active' : ''}`}
            href="/lookbook"
            aria-current={lookbookActive ? 'page' : undefined}
          >
            Lookbook
          </Link>
          {user ? (
            <Link
              className={`nav-link${user.role === 'client' ? '' : ' nav-secondary'}${nailsActive ? ' is-active' : ''}`}
              href="/my-nails"
              aria-current={nailsActive ? 'page' : undefined}
            >
              My Nails
            </Link>
          ) : null}
          {staff ? (
            <Link
              className={`nav-link nav-secondary${studioActive ? ' is-active' : ''}`}
              href="/studio"
              aria-current={studioActive ? 'page' : undefined}
            >
              Studio
            </Link>
          ) : null}
          {user ? (
            <>
              <form className="nav-signout" action="/api/auth/logout" method="post">
                <button className="nav-link" type="submit">
                  Sign out
                </button>
              </form>
              <button
                className="nav-link nav-menu-btn"
                type="button"
                aria-expanded={menuOpen}
                aria-controls="site-menu"
                onClick={() => setOpenForPath((current) => (current === pathname ? null : pathname))}
              >
                Menu
              </button>
            </>
          ) : (
            <Link
              className={`nav-link${pathname === '/login' ? ' is-active' : ''}`}
              href="/login"
              aria-current={pathname === '/login' ? 'page' : undefined}
            >
              Sign in
            </Link>
          )}
        </nav>
      </div>
      {user ? (
        <div
          className={`nav-drawer${menuOpen ? ' is-open' : ''}`}
          id="site-menu"
          aria-hidden={!menuOpen}
          inert={!menuOpen ? true : undefined}
        >
          <div className="nav-drawer-inner">
            {user && user.role !== 'client' ? (
              <Link
                className={`nav-link${nailsActive ? ' is-active' : ''}`}
                href="/my-nails"
                aria-current={nailsActive ? 'page' : undefined}
                onClick={closeMenu}
              >
                My Nails
              </Link>
            ) : null}
            {staff ? (
              <Link
                className={`nav-link${studioActive ? ' is-active' : ''}`}
                href="/studio"
                aria-current={studioActive ? 'page' : undefined}
                onClick={closeMenu}
              >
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
