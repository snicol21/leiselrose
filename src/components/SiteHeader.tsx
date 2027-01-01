'use client'

import { SiteHeaderClient } from './SiteHeaderClient'
import { useClientSession } from './useClientSession'

type HeaderUser = {
  role: 'admin' | 'co_admin' | 'client'
} | null

export function SiteHeader({ initialUser }: { initialUser: HeaderUser }) {
  const session = useClientSession()
  const user = session.resolved ? (session.role ? { role: session.role } : null) : initialUser
  return <SiteHeaderClient user={user} />
}
