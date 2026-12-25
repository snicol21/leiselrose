'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { LeiselRoseLogo } from './Logo'

type HeaderUser = {
  role: 'admin' | 'co_admin' | 'client'
} | null

export function SiteHeaderClient({ user }: { user: HeaderUser }) {
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const staff = user?.role === 'admin' || user?.role === 'co_admin'

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  return (
    <header className={`site-header${scrolled ? ' is-scrolled' : ''}`}>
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
                onClick={() => setMenuOpen((open) => !open)}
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
      {user && menuOpen ? (
        <div className="nav-drawer" id="site-menu">
          {user.role === 'client' ? (
            <Link className="nav-link" href="/my-nails" onClick={() => setMenuOpen(false)}>
              My Nails
            </Link>
          ) : null}
          {staff ? (
            <Link className="nav-link" href="/studio" onClick={() => setMenuOpen(false)}>
              Studio
            </Link>
          ) : null}
          <form action="/api/auth/logout" method="post">
            <button className="nav-link" type="submit">
              Sign out
            </button>
          </form>
        </div>
      ) : null}
    </header>
  )
}
