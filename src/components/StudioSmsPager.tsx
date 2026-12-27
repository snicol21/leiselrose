import Link from 'next/link'
import {
  studioSmsLogHref,
  studioSmsPageLabel,
  studioSmsShowingLabel,
  type StudioSmsLogPageMeta,
} from '@/lib/studio-sms-log'

export function StudioSmsPager({
  meta,
  extras = {},
}: {
  meta: StudioSmsLogPageMeta
  extras?: Record<string, string>
}) {
  if (meta.totalPages <= 1) return null

  const prevHref = studioSmsLogHref(meta.page - 1, extras)
  const nextHref = studioSmsLogHref(meta.page + 1, extras)

  return (
    <nav className="sms-pager" aria-label="SMS activity log pages">
      <div className="sms-pager-meta">
        <p className="meta">{studioSmsShowingLabel(meta)}</p>
        <p className="meta">{studioSmsPageLabel(meta)}</p>
      </div>
      <div className="sms-pager-controls">
        {meta.hasPrev ? (
          <Link className="btn btn-ghost" href={prevHref}>
            Previous
          </Link>
        ) : (
          <span className="btn btn-ghost" aria-disabled="true">
            Previous
          </span>
        )}
        {meta.hasNext ? (
          <Link className="btn btn-ghost" href={nextHref}>
            Next
          </Link>
        ) : (
          <span className="btn btn-ghost" aria-disabled="true">
            Next
          </span>
        )}
      </div>
    </nav>
  )
}
