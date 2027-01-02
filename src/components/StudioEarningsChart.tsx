'use client'

import type { StudioEarningsMonth } from '@/lib/analytics'
import {
  earningsBarAmountLabel,
  earningsBarScale,
  earningsChartMonths,
  earningsMonthReceivedCents,
  studioMonthShortLabel,
} from '@/lib/earnings-motion'
import styles from './StudioEarnings.module.css'

export function StudioEarningsChart({ months }: { months: StudioEarningsMonth[] }) {
  const chartMonths = earningsChartMonths(months)
  const chartMax = Math.max(0, ...chartMonths.map((month) => earningsMonthReceivedCents(month)))

  if (!chartMonths.length) return null

  return (
    <div
      className={`${styles.chart} ${styles.chartReady}`}
      role="img"
      aria-label="Received by month"
      data-earnings-chart="bars"
    >
      {chartMonths.map((month) => {
        const receivedCents = earningsMonthReceivedCents(month)
        const scale = earningsBarScale(receivedCents, chartMax)
        return (
          <div className={styles.chartCol} key={month.key}>
            <span className={styles.chartAmount}>{earningsBarAmountLabel(receivedCents)}</span>
            <div className={styles.chartTrack}>
              <span
                className={styles.chartBar}
                data-earnings-bar={month.key}
                style={{ ['--bar-scale' as string]: String(scale) }}
              />
            </div>
            <span className={styles.chartLabel}>{studioMonthShortLabel(month.key)}</span>
          </div>
        )
      })}
    </div>
  )
}
