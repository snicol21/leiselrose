'use client'

import Link from 'next/link'
import { forwardRef, type ComponentProps, type MouseEvent } from 'react'
import { handlePrimaryNavClick } from '@/lib/route-scroll'

type NavLinkProps = Omit<ComponentProps<typeof Link>, 'href'> & {
  href: string
}

export const NavLink = forwardRef<HTMLAnchorElement, NavLinkProps>(function NavLink(
  { href, onClick, ...props },
  ref,
) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    handlePrimaryNavClick(event, href)
    onClick?.(event)
  }

  return <Link {...props} ref={ref} href={href} data-nav-link="" onClick={handleClick} />
})
