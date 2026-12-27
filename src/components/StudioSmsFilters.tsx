import Link from 'next/link'
import {
  STUDIO_SMS_KIND_FILTERS,
  studioSmsActiveKindFilter,
  studioSmsKindFilterHref,
  studioSmsKindFilterLabel,
  type StudioSmsLogQuery,
} from '@/lib/studio-sms-log'

export function StudioSmsFilters({
  query,
}: {
  query: Pick<StudioSmsLogQuery, 'kind' | 'status' | 'q'>
}) {
  const active = studioSmsActiveKindFilter(query.kind)

  return (
    <div className="activity-filters" role="tablist" aria-label="SMS type filters">
      {STUDIO_SMS_KIND_FILTERS.map((value) => {
        const selected = active === value
        return (
          <Link
            key={value}
            className={`chip${selected ? ' is-active' : ''}`}
            href={studioSmsKindFilterHref(value, query)}
            role="tab"
            aria-selected={selected}
          >
            {studioSmsKindFilterLabel(value)}
          </Link>
        )
      })}
    </div>
  )
}
