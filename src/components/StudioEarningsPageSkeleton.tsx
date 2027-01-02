'use client'

import { SkeletonScreen } from '@/components/Skeleton'
import { readEarningsLayoutMemory } from '@/components/StudioEarningsLayoutMemory'
import earningsStyles from './StudioEarnings.module.css'

const EARNINGS_STAT_LABELS = [
  'All-time received',
  'This month received',
  'All-time charged',
  'All-time tips',
] as const

const DEFAULT_BAR_LABELS = ['Oct', 'Nov', 'Dec', 'Jan']

function EarningsMonthSkeleton({ open = false }: { open?: boolean }) {
  return (
    <section className={`panel ${earningsStyles.month}`} aria-hidden="true">
      <div className={earningsStyles.summary}>
        <div className={earningsStyles.monthCopy}>
          <h2 className={`${earningsStyles.monthLabel} skeleton-copy`}>
            <span className={earningsStyles.monthName}>December 2026</span>
          </h2>
          <p className={`${earningsStyles.monthCount} skeleton-copy`}>0 sets</p>
        </div>
        <div className={earningsStyles.money}>
          <p className={`${earningsStyles.total} skeleton-copy`}>$000</p>
          <p className={`${earningsStyles.tips} skeleton-copy`}>$0 tips</p>
        </div>
        <span className={earningsStyles.glyph} aria-hidden="true" />
      </div>
      {open ? (
        <div className={earningsStyles.sets}>
          <div className={earningsStyles.row}>
            <span className={earningsStyles.date}>
              <span className={`${earningsStyles.day} skeleton-copy`}>1</span>
              <span className={`${earningsStyles.weekday} skeleton-copy`}>Fri</span>
            </span>
            <span className={earningsStyles.copy}>
              <span className={`${earningsStyles.client} skeleton-copy`}>Client</span>
              <span className={`${earningsStyles.setName} skeleton-copy`}>Finished set</span>
            </span>
            <span className={earningsStyles.money}>
              <span className={`${earningsStyles.charge} skeleton-copy`}>$000</span>
              <span className={`${earningsStyles.tip} skeleton-copy`}>+$0 tip</span>
            </span>
            <span className={earningsStyles.glyph} aria-hidden="true" />
          </div>
        </div>
      ) : null}
    </section>
  )
}

function EarningsBarsSkeleton({ barCount }: { barCount: number }) {
  const count = Math.max(3, Math.min(12, barCount || 4))
  const labels = Array.from({ length: count }, (_, index) => DEFAULT_BAR_LABELS[index] || 'Mon')
  return (
    <div className={`${earningsStyles.chart} ${earningsStyles.chartReady}`} aria-hidden="true" data-earnings-chart="bars">
      {labels.map((label, index) => (
        <div className={earningsStyles.chartCol} key={`${label}-${index}`}>
          <span className={`${earningsStyles.chartAmount} skeleton-copy`}>$000</span>
          <div className={earningsStyles.chartTrack}>
            <span
              className={earningsStyles.chartBar}
              style={{ ['--bar-scale' as string]: String(0.45 + (index % 3) * 0.2), animation: 'none' }}
            />
          </div>
          <span className={`${earningsStyles.chartLabel} skeleton-copy`}>{label}</span>
        </div>
      ))}
    </div>
  )
}

export function StudioEarningsPageSkeleton() {
  const stored = readEarningsLayoutMemory()
  const layout = stored?.layout || 'chip'
  const barCount = stored?.barCount || 4

  return (
    <SkeletonScreen label="Loading earnings" className="studio-route-skeleton skeleton-page">
      <div data-earnings-skeleton={layout}>
        <h1 className="page-title skeleton-copy">Earnings</h1>
        <p className="lede skeleton-copy">Tap a set to open it.</p>
        <div className={`${earningsStyles.tileGrid} section`}>
          {EARNINGS_STAT_LABELS.map((label) => (
            <div className={earningsStyles.statCell} key={label}>
              <div className="panel stat" aria-hidden="true">
                <p className="meta skeleton-copy">{label}</p>
                <h2 className="skeleton-copy">
                  <span className={earningsStyles.count}>
                    <span className={earningsStyles.countSizer}>$000</span>
                    <span className={earningsStyles.countLive}>$000</span>
                  </span>
                </h2>
              </div>
              {label === 'This month received' && layout === 'chip' ? (
                <span className={`${earningsStyles.monthChip} skeleton-copy`} data-earnings-chip="skeleton">
                  Up $000 from December
                </span>
              ) : null}
            </div>
          ))}
        </div>
        {layout === 'bars' ? <EarningsBarsSkeleton barCount={barCount} /> : null}
        {layout === 'empty' ? null : (
          <div className={earningsStyles.months}>
            <EarningsMonthSkeleton open />
            <EarningsMonthSkeleton />
          </div>
        )}
      </div>
    </SkeletonScreen>
  )
}
