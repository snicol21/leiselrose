import { studioHeartedByLabel } from '@/lib/set-reactions'
import type { SetHeartSummary } from '@/lib/set-reaction-store'
import styles from './StudioHeartSummary.module.css'

function QuietHeartIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
      <path
        d="M12 21s-6.7-4.35-9.33-8.1C.8 10.2 1.4 6.7 4.2 5.2c1.8-1 4-.6 5.3.9L12 8.7l2.5-2.6c1.3-1.5 3.5-1.9 5.3-.9 2.8 1.5 3.4 5 1.53 7.7C18.7 16.65 12 21 12 21z"
        fill="currentColor"
      />
    </svg>
  )
}

export function StudioHeartSummary({ summary }: { summary: SetHeartSummary }) {
  const label = studioHeartedByLabel(summary.clientNames, summary.visitorCount, summary.count)
  if (!label) return null

  return (
    <p className={`meta ${styles.quiet}`}>
      <QuietHeartIcon />
      <span>{label}</span>
    </p>
  )
}
