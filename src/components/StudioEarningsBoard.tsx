import Link from 'next/link'
import { DisclosureChevron } from '@/components/DisclosureChevron'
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
  months,
  currentMonthKey,
}: {
  months: StudioEarningsMonth[]
  currentMonthKey: string
}) {
  return (
    <div className={styles.months}>
      {months.map((month) => (
        <details
          key={month.key}
          className={`panel ${styles.month}`}
          open={month.key === currentMonthKey}
        >
          <summary className={styles.summary}>
            <div className={styles.monthCopy}>
              <h2 className={styles.monthLabel}>{month.label}</h2>
              <p className={styles.monthCount}>
                {month.setCount} {month.setCount === 1 ? 'set' : 'sets'}
              </p>
            </div>
            <div className={styles.money}>
              <p className={styles.total}>{moneyLabel(month.receivedCents)}</p>
              <p className={styles.tips}>{monthTipsLabel(month.tipsCents)}</p>
            </div>
            <span className={styles.glyph} aria-hidden="true">
              <DisclosureChevron />
            </span>
          </summary>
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
        </details>
      ))}
    </div>
  )
}
