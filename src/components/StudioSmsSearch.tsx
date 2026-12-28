'use client'

import { useRouter } from 'next/navigation'
import { SearchField } from './SearchField'
import { studioSmsFilterHref, type StudioSmsLogQuery } from '@/lib/studio-sms-log'

export function StudioSmsSearch({
  query,
}: {
  query: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'>
}) {
  const router = useRouter()

  return (
    <SearchField
      id="sms-search"
      label="Search texts"
      placeholder="Search phone or message..."
      value={query.q}
      onChange={(event) => {
        router.replace(
          studioSmsFilterHref({
            kind: query.kind,
            status: query.status,
            q: event.target.value,
          }),
        )
      }}
    />
  )
}
