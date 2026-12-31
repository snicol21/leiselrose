'use client'

import { usePathname } from 'next/navigation'
import { NavLink } from '@/components/NavLink'
import { LEGAL_POLICY_JUMPS, isLegalPolicyHrefActive } from '@/lib/legal-policy'

export function LegalJumpNav() {
  const pathname = usePathname()

  return (
    <nav className="legal-jump" aria-label="Legal sections">
      {LEGAL_POLICY_JUMPS.map((jump) => {
        const active = isLegalPolicyHrefActive(pathname, jump.href)
        return (
          <NavLink
            key={jump.id}
            href={jump.href}
            className={active ? 'is-active' : undefined}
            aria-current={active ? 'page' : undefined}
          >
            {jump.label}
          </NavLink>
        )
      })}
    </nav>
  )
}
