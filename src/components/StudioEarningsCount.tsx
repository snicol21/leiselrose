'use client'

import { useEffect, useState } from 'react'
import { EARNINGS_COUNT_MS, earningsCountCents, earningsMoneyLabel } from '@/lib/earnings-motion'
import styles from './StudioEarnings.module.css'

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function StudioEarningsCount({ cents }: { cents: number }) {
  const finalLabel = earningsMoneyLabel(cents, false)
  const [label, setLabel] = useState(finalLabel)

  useEffect(() => {
    if (prefersReducedMotion() || cents <= 0) return
    const started = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const elapsed = now - started
      if (elapsed >= EARNINGS_COUNT_MS) {
        setLabel(finalLabel)
        return
      }
      setLabel(earningsMoneyLabel(earningsCountCents(cents, elapsed), false))
      frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(() => {
      setLabel(earningsMoneyLabel(0, false))
      frame = window.requestAnimationFrame(tick)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [cents, finalLabel])

  return (
    <span className={styles.count} data-earnings-value={finalLabel}>
      <span className={styles.countSizer} aria-hidden="true">
        {finalLabel}
      </span>
      <span className={styles.countLive}>{label}</span>
    </span>
  )
}
