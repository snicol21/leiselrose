'use client'

import Link from 'next/link'
import { isStaff } from '@/lib/access'
import { useClientSession } from './useClientSession'

export function HomeSecondaryCta() {
  const session = useClientSession()
  const user = session.role ? { role: session.role } : null
  const cta = !session.role
    ? { href: '/login', label: 'Client sign in' }
    : isStaff(user)
      ? { href: '/studio', label: 'Open studio' }
      : { href: '/my-nails', label: 'My nails' }

  return (
    <Link className="btn btn-ghost" href={cta.href}>
      {cta.label}
    </Link>
  )
}
