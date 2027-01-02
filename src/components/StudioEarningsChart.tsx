'use client'

import { useEffect, useRef, useState } from 'react'
import type { StudioEarningsMonth } from '@/lib/analytics'
import {
  earningsBarAmountLabel,
  earningsBarScale,
  earningsChartMonths,
  studioMonthShortLabel,
} from '@/lib/earnings-motion'
import styles from './StudioEarnings.module.css'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function StudioEarningsChart({ months }: { months: StudioEarningsMonth[] }) {
  const chartMonths = earningsChartMonths(months)
  const chartMax = Math.max(0, ...chartMonths.map((month) => month.receivedCents))
  const chartRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!chartMonths.length || prefersReducedMotion()) return
    const node = chartRef.current
    if (!node) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReady(true)
          observer.disconnect()
        }
      },
      { threshold: 0.2 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [chartMonths.length])

  if (!chartMonths.length) return null

  return (
    <div
      ref={chartRef}
      className={`${styles.chart}${ready ? ` ${styles.chartReady}` : ''}`}
      role="img"
      aria-label="Received by month"
      data-earnings-chart="bars"
    >
      {chartMonths.map((month) => {
        const scale = earningsBarScale(month.receivedCents, chartMax)
        return (
          <div className={styles.chartCol} key={month.key}>
            <span className={styles.chartAmount}>{earningsBarAmountLabel(month.receivedCents)}</span>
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
