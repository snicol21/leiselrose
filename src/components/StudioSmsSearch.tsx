'use client'

import { useRouter } from 'next/navigation'
import { SearchField } from './SearchField'
import { useUrlSearchInput } from './useUrlSearchInput'
import { studioSmsFilterHref, type StudioSmsLogQuery } from '@/lib/studio-sms-log'

export function StudioSmsSearch({
  query,
}: {
  query: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'>
}) {
  const router = useRouter()
  const search = useUrlSearchInput(query.q, (trimmed) => {
    router.replace(
      studioSmsFilterHref({
        kind: query.kind,
        status: query.status,
        q: trimmed,
      }),
    )
  })

  return (
    <SearchField
      id="sms-search"
      label="Search texts"
      placeholder="Search phone or message..."
      value={search.value}
      onChange={(event) => search.onChange(event.target.value)}
    />
  )
}
