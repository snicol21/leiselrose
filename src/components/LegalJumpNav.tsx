import Link from 'next/link'
import { LEGAL_POLICY_JUMPS } from '@/lib/legal-policy'

export function LegalJumpNav() {
  return (
    <nav className="legal-jump" aria-label="Legal sections">
      {LEGAL_POLICY_JUMPS.map((jump) => (
        <Link key={jump.id} href={jump.href}>
          {jump.label}
        </Link>
      ))}
    </nav>
  )
}
