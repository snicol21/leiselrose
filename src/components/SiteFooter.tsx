'use client'

import { SiteFooterClient } from '@/components/SiteFooterClient'
import { isStaff } from '@/lib/access'
import { useClientSession } from '@/components/useClientSession'

export function SiteFooter() {
  const session = useClientSession()
  const user = session.role ? { role: session.role } : null
  return (
    <SiteFooterClient
      client={session.role === 'client'}
      staff={isStaff(user)}
      signedIn={Boolean(session.role)}
    />
  )
}
