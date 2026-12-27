import { formatLovedBy } from '@/lib/set-reactions'
import type { SetHeartSummary } from '@/lib/set-reaction-store'

export function StudioHeartSummary({ summary }: { summary: SetHeartSummary }) {
  return (
    <section className="panel studio-heart-summary">
      <p className="kicker">Hearts</p>
      <h2>{summary.count === 1 ? '1 heart' : `${summary.count} hearts`}</h2>
      <p className="lede">{formatLovedBy(summary.clientNames, summary.visitorCount)}</p>
    </section>
  )
}
