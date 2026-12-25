'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { STUDIO_ACTIVITY_SEEN_EVENT } from '@/lib/studio-activity-events'

const LINKS = [
  { href: '/studio', label: 'Home' },
  { href: '/studio/activity', label: 'Activity' },
  { href: '/studio/sets', label: 'Sets' },
  { href: '/studio/clients', label: 'Clients' },
  { href: '/studio/admins', label: 'Admins' },
  { href: '/studio/appointments', label: 'Appts' },
  { href: '/studio/sms', label: 'SMS' },
]

export function StudioNav() {
  const pathname = usePathname()
  const [unreadCount, setUnreadCount] = useState(0)
  const onStudio = pathname.startsWith('/studio')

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

    const onSeen = () => setUnreadCount(0)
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

  if (!onStudio) return null

  return (
    <nav className="studio-nav" aria-label="Studio">
      {LINKS.map((link) => {
        const active = link.href === '/studio' ? pathname === '/studio' : pathname.startsWith(link.href)
        const showBadge = link.href === '/studio/activity' && unreadCount > 0
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`studio-nav-link${active ? ' is-active' : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <span className="studio-nav-label">
              {link.label}
              {showBadge ? (
                <span className="studio-nav-dot" aria-label={`${unreadCount} unread activity items`} />
              ) : null}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}
