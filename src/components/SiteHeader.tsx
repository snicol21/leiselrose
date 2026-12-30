'use client'

import { SiteHeaderClient } from './SiteHeaderClient'
import { useClientSession } from './useClientSession'

export function SiteHeader() {
  const session = useClientSession()
  return <SiteHeaderClient user={session.role ? { role: session.role } : null} />
}
