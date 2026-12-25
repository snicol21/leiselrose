import Link from 'next/link'
import { LeiselRoseLogo } from './Logo'
import { getCurrentUser } from '@/lib/auth'
import { isStaff } from '@/lib/access'

export async function SiteHeader() {
  const user = await getCurrentUser()

  return (
    <header className="site-header">
      <Link href="/" aria-label="Leisel Rose home">
        <LeiselRoseLogo size="nav" />
      </Link>
      <nav className="nav" aria-label="Primary">
        <Link className="nav-link" href="/lookbook">
          Lookbook
        </Link>
        {user?.role === 'client' ? (
          <Link className="nav-link" href="/my-nails">
            My Nails
          </Link>
        ) : null}
        {isStaff(user) ? (
          <Link className="nav-link" href="/studio">
            Studio
          </Link>
        ) : null}
        {user ? (
          <form action="/api/auth/logout" method="post">
            <button className="nav-link" type="submit">
              Sign out
            </button>
          </form>
        ) : (
          <Link className="nav-link" href="/login">
            Sign in
          </Link>
        )}
      </nav>
    </header>
  )
}
