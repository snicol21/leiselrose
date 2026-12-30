'use client'

import { isStaff } from '@/lib/access'
import type { PublicLookbookSet } from '@/lib/privacy'
import { SetCard } from './SetCard'
import { useClientSession } from './useClientSession'

export function HomeSetCard({
  set,
  eager = false,
}: {
  set: PublicLookbookSet
  eager?: boolean
}) {
  const session = useClientSession()
  const staff = isStaff(session.role ? { role: session.role } : null)
  return (
    <SetCard
      set={set}
      href={`/lookbook/${set.id}`}
      editHref={staff ? `/studio/sets/${set.id}` : undefined}
      sharePath={`/sets/${set.id}`}
      eager={eager}
    />
  )
}
