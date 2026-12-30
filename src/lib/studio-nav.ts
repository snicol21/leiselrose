export type StudioNavLink = {
  href: string
  label: string
}

export const STUDIO_NAV_LINKS: StudioNavLink[] = [
  { href: '/studio', label: 'Home' },
  { href: '/studio/activity', label: 'Activity' },
  { href: '/studio/sets', label: 'Sets' },
  { href: '/studio/clients', label: 'Clients' },
  { href: '/studio/admins', label: 'Admins' },
  { href: '/studio/appointments', label: 'Appts' },
  { href: '/studio/sms', label: 'SMS' },
]

export const STUDIO_MOBILE_PRIMARY_LINKS: StudioNavLink[] = [
  { href: '/studio', label: 'Home' },
  { href: '/studio/sets', label: 'Sets' },
  { href: '/studio/clients', label: 'Clients' },
  { href: '/studio/appointments', label: 'Appts' },
]

export const STUDIO_MOBILE_MORE_LINKS: StudioNavLink[] = [
  { href: '/studio/activity', label: 'Activity' },
  { href: '/studio/admins', label: 'Admins' },
  { href: '/studio/sms', label: 'SMS' },
  { href: '/studio/earnings', label: 'Earnings' },
]

export const STUDIO_MOBILE_ACCOUNT_LINKS: StudioNavLink[] = [
  { href: '/my-nails', label: 'My nails' },
]

export function isStudioPath(pathname: string): boolean {
  return pathname === '/studio' || pathname.startsWith('/studio/')
}

export function isStudioNavLinkActive(pathname: string, href: string): boolean {
  if (href === '/studio') return pathname === '/studio'
  return pathname.startsWith(href)
}

export function isStudioMorePath(pathname: string): boolean {
  return STUDIO_MOBILE_MORE_LINKS.some((link) => isStudioNavLinkActive(pathname, link.href))
}
