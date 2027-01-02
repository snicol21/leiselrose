'use client'

import Link from 'next/link'
import { useState } from 'react'
import { DisclosureChevron } from '@/components/DisclosureChevron'
import { StudioEarningsChart } from '@/components/StudioEarningsChart'
import { EarningsSwoosh, TinyRoseMark } from '@/components/TinyRoseMark'
import {
  formatDisplayMoney,
  formatStudioVisitDay,
  type StudioEarningsMonth,
} from '@/lib/analytics'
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
  bestMonthKey,
}: {
  initialMonths: StudioEarningsMonth[]
  currentMonthKey: string
  initialNextOffset: number
  initialHasMore: boolean
  bestMonthKey: string | null
}) {
  const [months, setMonths] = useState(initialMonths)
  const [nextOffset, setNextOffset] = useState(initialNextOffset)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loadingMore, setLoadingMore] = useState(false)
  const [openKeys, setOpenKeys] = useState(() => new Set([currentMonthKey]))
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
      <StudioEarningsChart months={months} />
    <div className={styles.months} data-best-month-key={bestMonthKey || undefined}>
      {months.map((month) => {
        const open = openKeys.has(month.key)
        const panelId = `earnings-month-${month.key}`
        const topMonth = bestMonthKey === month.key
        return (
          <section
            key={month.key}
            className={`panel ${styles.month}${open ? ` ${styles.monthOpen}` : ''}`}
            data-earnings-month={month.key}
            data-best-month={topMonth ? 'true' : undefined}
          >
            <button
              type="button"
              className={styles.summary}
              aria-expanded={open}
              aria-controls={panelId}
              onClick={() => toggleMonth(month.key)}
            >
              <div className={styles.monthCopy}>
                <h2 className={styles.monthLabel}>
                  <span className={styles.monthName}>{month.label}</span>
                </h2>
                <p className={styles.monthCount}>
                  <span>
                    {month.setCount} {month.setCount === 1 ? 'set' : 'sets'}
                  </span>
                  {topMonth ? (
                    <span className={styles.bestMonth} aria-label="Best month">
                      <TinyRoseMark />
                      <span className={styles.bestMonthLabel}>Best month</span>
                    </span>
                  ) : null}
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
