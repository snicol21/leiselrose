import type { CSSProperties, ReactNode } from 'react'
import { PickStrip } from './PickStrip'
import historyCardStyles from './StudioClientSetCard.module.css'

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
      <div className="card-media">
        <Skeleton className="skeleton-card-photo card-photo" />
      </div>
      <div className="card-body">
        <h3 className="skeleton-copy">Set title</h3>
        <p className="meta skeleton-copy">Almond · Medium · Gel-X</p>
        <div className="tag-row card-tag-row">
          <span className="tag skeleton-copy">Chrome</span>
          <span className="tag skeleton-copy">French</span>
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
      <h2 className="skeleton-copy">Finished set</h2>
      <p className="meta skeleton-copy">Jan 1, 2026 · Almond · Medium · Gel-X</p>
      <div className="chip-row client-set-actions">
        <span className="btn btn-primary skeleton-btn-mirror">Share</span>
        <span className="btn btn-ghost skeleton-btn-mirror">Open receipt</span>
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

function StudioHistorySetCardSkeleton() {
  return (
    <article className={`timeline-card ${historyCardStyles.card}`} aria-hidden="true">
      <HistoryThumbsSkeleton />
      <div className={historyCardStyles.body}>
        <h3 className="skeleton-copy">Finished set</h3>
        <p className="meta skeleton-copy">Jan 1, 2026 · Almond · Medium · Gel-X</p>
        <p className="meta skeleton-copy">$55 + $10 tip</p>
        <div className={historyCardStyles.actions}>
          <span className="btn btn-ghost skeleton-btn-mirror">Venmo QR</span>
          <span className="btn btn-ghost skeleton-btn-mirror">In Lookbook</span>
        </div>
      </div>
    </article>
  )
}

export function StudioHistoryTimelineSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="timeline">
      {Array.from({ length: count }, (_, index) => (
        <StudioHistorySetCardSkeleton key={index} />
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

export function StudioAppointmentCardSkeleton() {
  return (
    <article className="panel stack appointment-card" aria-hidden="true">
      <h3 className="appointment-when skeleton-copy">Appointment time</h3>
      <p className="appointment-who">
        <span className="appointment-client skeleton-copy">Client name</span>
        <span className="appointment-style skeleton-copy">Planned style</span>
      </p>
      <p className="status-badge skeleton-copy">Reminder sends tomorrow</p>
      <p className="meta skeleton-copy">Appointment notes</p>
      <div className="appointment-card-actions">
        <span className="btn btn-ghost skeleton-btn-mirror">Edit</span>
      </div>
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
      <header className="page-heading">
        <p className="kicker skeleton-copy">Lookbook set</p>
        <h1 className="page-title skeleton-copy">Finished set</h1>
        <div className="rose-vine-divider rose-vine-placeholder" aria-hidden="true" />
      </header>
      <p className="lede skeleton-copy">Almond · Medium · Gel-X</p>
      <p className="meta skeleton-copy">January 1, 2026</p>
      <div className="set-heart-row">
        <span className="heart-toggle skeleton-btn-mirror">Heart</span>
      </div>
      <div className="card-grid lookbook-photos">
        <Skeleton className="skeleton-detail-photo detail-photo" />
        <Skeleton className="skeleton-detail-photo detail-photo" />
        <Skeleton className="skeleton-detail-photo detail-photo" />
      </div>
      <div className="tag-row">
        <span className="tag skeleton-copy">Almond</span>
        <span className="tag skeleton-copy">Medium</span>
        <span className="tag skeleton-copy">Gel-X</span>
      </div>
      <div className="hero-actions">
        <span className="btn btn-primary skeleton-btn-mirror">Share</span>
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
      <div className="lookbook-controls">
        <span className="lookbook-filters-toggle skeleton-btn-mirror">Filters</span>
        <div className="lookbook-sort">
          <span className="lookbook-sort-option is-active skeleton-btn-mirror">Newest</span>
          <span className="lookbook-sort-option skeleton-btn-mirror">Most loved</span>
        </div>
      </div>
    </div>
  )
}
