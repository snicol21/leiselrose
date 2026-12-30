import type { CSSProperties, ReactNode } from 'react'
import { PickStrip } from './PickStrip'

export function Skeleton({
  className = '',
  style,
}: {
  className?: string
  style?: CSSProperties
}) {
  return <span className={`skeleton-block ${className}`.trim()} style={style} aria-hidden="true" />
}

export function SkeletonScreen({
  label,
  children,
  className = '',
}: {
  label: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={`skeleton-screen ${className}`.trim()} role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

export function FetchErrorState({
  title,
  body,
  action,
}: {
  title: string
  body: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state panel fetch-error" role="alert">
      <h2>{title}</h2>
      <p className="meta">{body}</p>
      {action ? <div className="hero-actions">{action}</div> : null}
    </div>
  )
}

function SetCardSkeleton() {
  return (
    <article className="card skeleton-set-card" aria-hidden="true">
      <Skeleton className="skeleton-card-photo" />
      <div className="card-body skeleton-card-body">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line" />
        <div className="skeleton-chip-row card-tag-row">
          <Skeleton className="skeleton-chip" />
          <Skeleton className="skeleton-chip" />
        </div>
      </div>
    </article>
  )
}

export function SetCardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="card-grid">
      {Array.from({ length: count }, (_, index) => (
        <SetCardSkeleton key={index} />
      ))}
    </div>
  )
}

export function PickStripSkeleton({ count = 3 }: { count?: number }) {
  return (
    <PickStrip>
      {Array.from({ length: count }, (_, index) => (
        <SetCardSkeleton key={index} />
      ))}
    </PickStrip>
  )
}

function StudioSetRowSkeleton() {
  return (
    <article className="panel set-row skeleton-set-row" aria-hidden="true">
      <Skeleton className="skeleton-set-row-thumb" />
      <div className="skeleton-set-row-copy">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
      </div>
      <div className="skeleton-set-row-actions">
        <Skeleton className="skeleton-icon-btn" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
      </div>
    </article>
  )
}

export function StudioSetListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="stack">
      {Array.from({ length: count }, (_, index) => (
        <StudioSetRowSkeleton key={index} />
      ))}
    </div>
  )
}

function HistoryThumbsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="history-thumbs">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton className="skeleton-history-thumb" key={index} />
      ))}
    </div>
  )
}

function TimelineCardSkeleton() {
  return (
    <article className="timeline-card" aria-hidden="true">
      <HistoryThumbsSkeleton />
      <Skeleton className="skeleton-line skeleton-line-lg" />
      <Skeleton className="skeleton-line" />
      <div className="chip-row client-set-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
    </article>
  )
}

export function TimelineSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="timeline">
      {Array.from({ length: count }, (_, index) => (
        <TimelineCardSkeleton key={index} />
      ))}
    </div>
  )
}

function ClientCardSkeleton() {
  return (
    <article className="panel stack client-card" aria-hidden="true">
      <Skeleton className="skeleton-line skeleton-line-lg" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <div className="client-set-thumbs">
        <Skeleton className="skeleton-client-thumb" />
        <Skeleton className="skeleton-client-thumb" />
        <Skeleton className="skeleton-client-thumb" />
      </div>
      <div className="client-card-action-row">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      <Skeleton className="skeleton-btn skeleton-btn-block" />
    </article>
  )
}

export function ClientListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="stack client-list">
      {Array.from({ length: count }, (_, index) => (
        <ClientCardSkeleton key={index} />
      ))}
    </div>
  )
}

export function StatGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="stat-grid section">
      {Array.from({ length: count }, (_, index) => (
        <div className="panel skeleton-stat" key={index} aria-hidden="true">
          <Skeleton className="skeleton-line skeleton-line-sm" />
          <Skeleton className="skeleton-line skeleton-line-lg" />
        </div>
      ))}
    </div>
  )
}

export function ActivityListSkeleton({ count = 5 }: { count?: number }) {
  return (
    <ol className="activity-list">
      {Array.from({ length: count }, (_, index) => (
        <li className="activity-item" key={index} aria-hidden="true">
          <Skeleton className="skeleton-activity-dot" />
          <div className="skeleton-activity-copy">
            <Skeleton className="skeleton-line skeleton-line-lg" />
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-line skeleton-line-sm" />
          </div>
        </li>
      ))}
    </ol>
  )
}

export function AppointmentCardSkeleton() {
  return (
    <article className="panel stack appointment-card" aria-hidden="true">
      <Skeleton className="skeleton-line skeleton-line-lg" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-btn skeleton-btn-block" />
    </article>
  )
}

export function FormSkeleton({ fields = 5 }: { fields?: number }) {
  return (
    <div className="panel stack" aria-hidden="true">
      {Array.from({ length: fields }, (_, index) => (
        <div className="field" key={index}>
          <Skeleton className="skeleton-line skeleton-line-sm" />
          <Skeleton className="skeleton-input" />
        </div>
      ))}
      <Skeleton className="skeleton-btn skeleton-btn-block" />
    </div>
  )
}

export function DetailPageSkeleton() {
  return (
    <article className="share-set">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title" />
      <div className="rose-vine-divider rose-vine-placeholder" aria-hidden="true" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <div className="set-heart-row">
        <Skeleton className="skeleton-btn" />
      </div>
      <Skeleton className="skeleton-detail-photo" />
      <HistoryThumbsSkeleton count={4} />
      <div className="skeleton-chip-row card-tag-row">
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
      </div>
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
    </article>
  )
}

export function ReceiptSkeleton() {
  return (
    <div className="receipt-wrap">
      <article className="receipt-card">
        <Skeleton className="skeleton-logo" />
        <Skeleton className="skeleton-detail-photo" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-title" />
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line" />
        <div className="skeleton-chip-row">
          <Skeleton className="skeleton-chip" />
          <Skeleton className="skeleton-chip" />
        </div>
        <Skeleton className="skeleton-btn skeleton-btn-block" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-thank-you" />
      </article>
    </div>
  )
}

export function LookbookFiltersSkeleton() {
  return (
    <div className="lookbook-toolbar" aria-hidden="true">
      <Skeleton className="skeleton-input" />
      <div className="lookbook-toolbar-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
    </div>
  )
}
