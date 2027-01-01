'use client'

import { usePathname } from 'next/navigation'
import { FooterSignOff } from '@/components/FooterSignOff'
import { LeiselRoseLogo } from '@/components/Logo'
import { NavLink } from '@/components/NavLink'
import { LEGAL_POLICY_JUMPS, isLegalPolicyHrefActive } from '@/lib/legal-policy'
import { isStudioPath } from '@/lib/rose-draw'
import { studioYear } from '@/lib/studio-time'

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
          <NavLink href="/" aria-label="Leisel Rose home" className="site-footer-logo">
            <LeiselRoseLogo size="nav" className="lr-logo-footer" />
          </NavLink>
          <p className="site-footer-tagline">Custom hand-painted nail sets by Leisel Rose.</p>
          {isStudioPath(pathname) ? null : <FooterSignOff />}
        </div>
        <nav className="site-footer-nav" aria-label="Footer">
          <NavLink href="/" aria-current={pathname === '/' ? 'page' : undefined}>
            Home
          </NavLink>
          <NavLink
            href="/lookbook"
            aria-current={pathname === '/lookbook' || pathname.startsWith('/lookbook/') ? 'page' : undefined}
          >
            Lookbook
          </NavLink>
          {client || staff ? (
            <NavLink href="/my-nails" aria-current={pathname === '/my-nails' ? 'page' : undefined}>
              My nails
            </NavLink>
          ) : null}
          <NavLink href="/about" aria-current={pathname === '/about' ? 'page' : undefined}>
            About
          </NavLink>
          {staff ? (
            <>
              <NavLink href="/studio" aria-current={pathname === '/studio' ? 'page' : undefined}>
                Studio
              </NavLink>
              <NavLink
                href="/studio/sets"
                aria-current={pathname === '/studio/sets' || pathname.startsWith('/studio/sets/') ? 'page' : undefined}
              >
                All sets
              </NavLink>
              <NavLink
                href="/studio/clients"
                aria-current={
                  pathname === '/studio/clients' || pathname.startsWith('/studio/clients/') ? 'page' : undefined
                }
              >
                Clients
              </NavLink>
            </>
          ) : null}
          {!signedIn ? (
            <NavLink href="/login" aria-current={pathname === '/login' ? 'page' : undefined}>
              Client sign in
            </NavLink>
          ) : null}
        </nav>
        <div className="site-footer-legal">
          <p className="site-footer-copy">© {studioYear() || ''} Leisel Rose</p>
          <nav className="site-footer-legal-nav" aria-label="Legal">
            {LEGAL_POLICY_JUMPS.map((jump) => (
              <NavLink
                key={jump.href}
                href={jump.href}
                aria-current={isLegalPolicyHrefActive(pathname, jump.href) ? 'page' : undefined}
              >
                {jump.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  )
}
