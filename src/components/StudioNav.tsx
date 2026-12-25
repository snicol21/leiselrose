'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/studio', label: 'Home' },
  { href: '/studio/sets', label: 'Sets' },
  { href: '/studio/clients', label: 'Clients' },
  { href: '/studio/admins', label: 'Admins' },
  { href: '/studio/appointments', label: 'Appts' },
  { href: '/studio/sms', label: 'SMS' },
]

export function StudioNav() {
  const pathname = usePathname()
  if (!pathname.startsWith('/studio')) return null

  return (
    <nav className="studio-nav" aria-label="Studio">
      {LINKS.map((link) => {
        const active = link.href === '/studio' ? pathname === '/studio' : pathname.startsWith(link.href)
        return (
          <Link key={link.href} href={link.href} className={`studio-nav-link${active ? ' is-active' : ''}`}>
            {link.label}
          </Link>
        )
      })}
    </nav>
  )
}
