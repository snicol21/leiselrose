import Link from 'next/link'
import { LeiselRoseLogo } from '@/components/Logo'
import { isStaff } from '@/lib/access'
import { getCurrentUser } from '@/lib/auth'

export async function SiteFooter() {
  const user = await getCurrentUser()
  const staff = isStaff(user)
  const client = user?.role === 'client'

  return (
    <footer className="site-footer">
      <div className="site-footer-inner wrap">
        <div className="site-footer-brand">
          <Link href="/" aria-label="Leisel Rose home" className="site-footer-logo">
            <LeiselRoseLogo size="nav" className="lr-logo-footer" />
          </Link>
          <p className="site-footer-tagline">Custom hand-painted nail sets by Leisel Rose.</p>
        </div>
        <nav className="site-footer-nav" aria-label="Footer">
          <Link href="/">Home</Link>
          <Link href="/lookbook">Lookbook</Link>
          {client || staff ? <Link href="/my-nails">My Nails</Link> : null}
          {staff ? (
            <>
              <Link href="/studio">Studio</Link>
              <Link href="/studio/sets">All Sets</Link>
              <Link href="/studio/clients">Clients</Link>
            </>
          ) : null}
          {!user ? <Link href="/login">Client Sign In</Link> : null}
        </nav>
      </div>
    </footer>
  )
}
