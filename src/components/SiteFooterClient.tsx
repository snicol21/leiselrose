'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { FooterSignOff } from '@/components/FooterSignOff'
import { LeiselRoseLogo } from '@/components/Logo'
import { isStudioPath } from '@/lib/rose-draw'

export function SiteFooterClient({
  client,
  staff,
  signedIn,
}: {
  client: boolean
  staff: boolean
  signedIn: boolean
}) {
  const pathname = usePathname()

  return (
    <footer className="site-footer">
      <div className="site-footer-inner wrap">
        <div className="site-footer-brand">
          <Link href="/" aria-label="Leisel Rose home" className="site-footer-logo">
            <LeiselRoseLogo size="nav" className="lr-logo-footer" />
          </Link>
          <p className="site-footer-tagline">Custom hand-painted nail sets by Leisel Rose.</p>
          {isStudioPath(pathname) ? null : <FooterSignOff />}
        </div>
        <nav className="site-footer-nav" aria-label="Footer">
          <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}>
            Home
          </Link>
          <Link
            href="/lookbook"
            aria-current={pathname === '/lookbook' || pathname.startsWith('/lookbook/') ? 'page' : undefined}
          >
            Lookbook
          </Link>
          {client || staff ? (
            <Link href="/my-nails" aria-current={pathname === '/my-nails' ? 'page' : undefined}>
              My nails
            </Link>
          ) : null}
          <Link href="/about" aria-current={pathname === '/about' ? 'page' : undefined}>
            About
          </Link>
          {staff ? (
            <>
              <Link href="/studio" aria-current={pathname === '/studio' ? 'page' : undefined}>
                Studio
              </Link>
              <Link
                href="/studio/sets"
                aria-current={pathname === '/studio/sets' || pathname.startsWith('/studio/sets/') ? 'page' : undefined}
              >
                All sets
              </Link>
              <Link
                href="/studio/clients"
                aria-current={
                  pathname === '/studio/clients' || pathname.startsWith('/studio/clients/') ? 'page' : undefined
                }
              >
                Clients
              </Link>
            </>
          ) : null}
          {!signedIn ? (
            <Link href="/login" aria-current={pathname === '/login' ? 'page' : undefined}>
              Client sign in
            </Link>
          ) : null}
        </nav>
        <div className="site-footer-legal">
          <p className="site-footer-copy">© {new Date().getFullYear()} Leisel Rose</p>
          <nav className="site-footer-legal-nav" aria-label="Legal">
            <Link href="/legal#privacy">Privacy</Link>
            <Link href="/legal#sms">SMS policy</Link>
            <Link href="/legal#terms">Terms</Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
