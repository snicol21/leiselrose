'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { shouldCloseMenuOnScroll } from '@/lib/menu'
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

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12)
      if (menuOpen && shouldCloseMenuOnScroll(menuScrollStart.current, window.scrollY)) {
        setOpenForPath(null)
      }
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [menuOpen])

  useEffect(() => {
    if (!menuOpen) return
    menuScrollStart.current = window.scrollY

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpenForPath(null)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpenForPath(null)
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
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
          <Link className="nav-link" href="/lookbook">
            Lookbook
          </Link>
          {user?.role === 'client' ? (
            <Link className="nav-link nav-secondary" href="/my-nails">
              My Nails
            </Link>
          ) : null}
          {staff ? (
            <Link className="nav-link nav-secondary" href="/studio">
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
            <Link className="nav-link" href="/login">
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
            {user.role === 'client' ? (
              <Link className="nav-link" href="/my-nails" onClick={closeMenu}>
                My Nails
              </Link>
            ) : null}
            {staff ? (
              <Link className="nav-link" href="/studio" onClick={closeMenu}>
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
