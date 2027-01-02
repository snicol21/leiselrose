'use client'

import Link from 'next/link'
import { useState } from 'react'
import { DisclosureChevron } from '@/components/DisclosureChevron'
import { EarningsSwoosh, TinyRoseMark } from '@/components/TinyRoseMark'
import { highestMonthKey } from '@/lib/rose-draw'
import {
  formatDisplayMoney,
  formatStudioVisitDay,
  type StudioEarningsMonth,
} from '@/lib/analytics'
import { earningsBarScale } from '@/lib/earnings-motion'
import styles from './StudioEarnings.module.css'

function moneyLabel(cents: number): string {
  return formatDisplayMoney(cents) || 'None'
}

function monthTipsLabel(cents: number): string {
  return `${formatDisplayMoney(cents) || '$0'} tips`
}

function rowTipLabel(cents: number): string {
  const tip = formatDisplayMoney(cents)
  return tip ? `+${tip} tip` : 'No tip'
}

export function StudioEarningsBoard({
  initialMonths,
  currentMonthKey,
  initialNextOffset,
  initialHasMore,
}: {
  initialMonths: StudioEarningsMonth[]
  currentMonthKey: string
  initialNextOffset: number
  initialHasMore: boolean
}) {
  const [months, setMonths] = useState(initialMonths)
  const [nextOffset, setNextOffset] = useState(initialNextOffset)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loadingMore, setLoadingMore] = useState(false)
  const [openKeys, setOpenKeys] = useState(() => new Set([currentMonthKey]))
  const chartMonths = months.slice(0, 6).slice().reverse()
  const chartMax = Math.max(0, ...chartMonths.map((month) => month.receivedCents))

  function toggleMonth(key: string) {
    setOpenKeys((current) => {
      const next = new Set(current)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  async function showOlderMonths() {
    if (!hasMore || loadingMore) return
    setLoadingMore(true)
    try {
      const response = await fetch(`/api/studio/earnings?offset=${nextOffset}`)
      if (!response.ok) return
      const page = (await response.json()) as {
        months?: StudioEarningsMonth[]
        nextOffset?: number
        hasMore?: boolean
      }
      const incoming = Array.isArray(page.months) ? page.months : []
      setMonths((current) => {
        const seen = new Set(current.map((month) => month.key))
        return [...current, ...incoming.filter((month) => !seen.has(month.key))]
      })
      setNextOffset(typeof page.nextOffset === 'number' ? page.nextOffset : nextOffset)
      setHasMore(Boolean(page.hasMore))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <>
      {chartMonths.length ? (
        <div className={styles.chart} role="img" aria-label="Received by month">
          {chartMonths.map((month) => {
            const scale = earningsBarScale(month.receivedCents, chartMax)
            return (
              <div className={styles.chartCol} key={month.key}>
                <div className={styles.chartTrack}>
                  <span
                    className={styles.chartBar}
                    data-earnings-bar={month.key}
                    style={{ ['--bar-scale' as string]: String(scale) }}
                  />
                </div>
                <span className={styles.chartLabel}>{month.label.split(' ')[0]}</span>
              </div>
            )
          })}
        </div>
      ) : null}
    <div className={styles.months}>
      {months.map((month) => {
        const open = openKeys.has(month.key)
        const panelId = `earnings-month-${month.key}`
        const topMonth = highestMonthKey(months) === month.key
        return (
          <section key={month.key} className={`panel ${styles.month}${open ? ` ${styles.monthOpen}` : ''}`}>
            <button
              type="button"
              className={styles.summary}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => toggleMonth(month.key)}
            >
              <div className={styles.monthCopy}>
                <h2 className={styles.monthLabel}>
                  {month.label}
                  {topMonth ? <TinyRoseMark /> : null}
                </h2>
                <p className={styles.monthCount}>
                  {month.setCount} {month.setCount === 1 ? 'set' : 'sets'}
                </p>
              </div>
              <div className={styles.money}>
                <p className={styles.total}>{moneyLabel(month.receivedCents)}</p>
                {open ? <EarningsSwoosh playId={`${month.key}-open`} /> : null}
                <p className={styles.tips}>{monthTipsLabel(month.tipsCents)}</p>
              </div>
              <span className={styles.glyph} aria-hidden="true">
                <DisclosureChevron />
              </span>
            </button>
            <div
              id={panelId}
              className={`${styles.panel}${open ? ` ${styles.panelOpen}` : ''}`}
              aria-hidden={!open}
              inert={!open}
            >
              <div className={styles.panelInner}>
                <div className={styles.sets}>
                  {month.sets.map((set) => {
                    const visit = formatStudioVisitDay(set.completedAt)
                    const hasTip = set.tipCents > 0
                    return (
                      <Link key={set.id} className={styles.row} href={`/studio/sets/${set.id}`}>
                        <span className={styles.date}>
                          <span className={styles.day}>{visit.day}</span>
                          <span className={styles.weekday}>{visit.weekday}</span>
                        </span>
                        <span className={styles.copy}>
                          <span className={styles.client}>{set.clientFirstName}</span>
                          <span className={styles.setName}>{set.title}</span>
                        </span>
                        <span className={styles.money}>
                          <span className={styles.charge}>{moneyLabel(set.chargedCents)}</span>
                          <span className={hasTip ? styles.tip : styles.noTip}>{rowTipLabel(set.tipCents)}</span>
                        </span>
                        <span className={styles.glyph} aria-hidden="true">
                          ›
                        </span>
                      </Link>
                    )
                  })}
                </div>
              </div>
            </div>
          </section>
        )
      })}
      {hasMore ? (
        <button
          type="button"
          className={`btn btn-ghost ${styles.moreMonths}`}
          onClick={() => void showOlderMonths()}
          disabled={loadingMore}
        >
          {loadingMore ? 'Loading older months' : 'Show older months'}
        </button>
      ) : null}
    </div>
    </>
  )
}
