import {
  ActivityListSkeleton,
  AppointmentCardSkeleton,
  ClientListSkeleton,
  DetailPageSkeleton,
  FormSkeleton,
  LookbookFiltersSkeleton,
  PickStripSkeleton,
  ReceiptSkeleton,
  SetCardGridSkeleton,
  Skeleton,
  SkeletonScreen,
  StatGridSkeleton,
  StudioSetListSkeleton,
  TimelineSkeleton,
} from '@/components/Skeleton'
import { BackBreadcrumbBarSkeleton } from '@/components/BackBreadcrumbBarSkeleton'
import '@/app/(frontend)/studio-track-c.css'
import '@/components/public-ux.css'
import '@/components/section-head.css'

export function HomePageSkeleton() {
  return (
    <SkeletonScreen label="Loading home">
      <section className="hero">
        <div>
          <Skeleton className="skeleton-line skeleton-line-sm" />
          <Skeleton className="skeleton-title" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
          <div className="hero-actions">
            <Skeleton className="skeleton-btn" />
            <Skeleton className="skeleton-btn" />
          </div>
        </div>
        <Skeleton className="skeleton-hero-emblem" />
      </section>
      <section className="section">
        <div className="section-head">
          <Skeleton className="skeleton-line skeleton-line-lg" />
        </div>
        <PickStripSkeleton />
      </section>
      <section className="section">
        <div className="section-head">
          <Skeleton className="skeleton-line skeleton-line-lg" />
        </div>
        <SetCardGridSkeleton />
      </section>
    </SkeletonScreen>
  )
}

export function LookbookPageSkeleton() {
  return (
    <SkeletonScreen label="Loading lookbook" className="lookbook-page">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <LookbookFiltersSkeleton />
      <SetCardGridSkeleton />
    </SkeletonScreen>
  )
}

export function LookbookBrowserSkeleton() {
  return (
    <SkeletonScreen label="Loading lookbook sets">
      <LookbookFiltersSkeleton />
      <SetCardGridSkeleton />
    </SkeletonScreen>
  )
}

export function DetailRouteSkeleton() {
  return (
    <SkeletonScreen label="Loading set">
      <BackBreadcrumbBarSkeleton />
      <DetailPageSkeleton />
    </SkeletonScreen>
  )
}

export function ReceiptRouteSkeleton() {
  return (
    <SkeletonScreen label="Loading receipt">
      <BackBreadcrumbBarSkeleton />
      <ReceiptSkeleton />
    </SkeletonScreen>
  )
}

export function MyNailsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading your sets">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
      </div>
      <Skeleton className="skeleton-line" />
      <TimelineSkeleton />
    </SkeletonScreen>
  )
}

export function LoginPageSkeleton() {
  return (
    <SkeletonScreen label="Loading sign in">
      <BackBreadcrumbBarSkeleton />
      <div className="auth-card panel">
        <Skeleton className="skeleton-logo" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-title" />
        <Skeleton className="skeleton-line" />
        <FormSkeleton fields={2} />
      </div>
    </SkeletonScreen>
  )
}

export function StudioHomeSkeleton() {
  return (
    <SkeletonScreen label="Loading studio home" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <section className="panel stack studio-activity">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <ActivityListSkeleton count={4} />
      </section>
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      <StatGridSkeleton />
      <section className="section">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <StudioSetListSkeleton />
      </section>
    </SkeletonScreen>
  )
}

export function StudioSetsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading sets" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
      </div>
      <Skeleton className="skeleton-input" />
      <div className="skeleton-chip-row">
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
      </div>
      <StudioSetListSkeleton />
    </SkeletonScreen>
  )
}

export function StudioSetEditorSkeleton() {
  return (
    <SkeletonScreen label="Loading set editor" className="studio-route-skeleton">
      <BackBreadcrumbBarSkeleton />
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
      </div>
      <FormSkeleton fields={6} />
    </SkeletonScreen>
  )
}

export function StudioClientsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading clients" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-input" />
      <ClientListSkeleton />
    </SkeletonScreen>
  )
}

export function StudioClientHistorySkeleton() {
  return (
    <SkeletonScreen label="Loading client history" className="studio-route-skeleton">
      <BackBreadcrumbBarSkeleton />
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      <StatGridSkeleton count={3} />
      <section className="section">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <AppointmentCardSkeleton />
      </section>
      <section className="section">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <TimelineSkeleton />
      </section>
    </SkeletonScreen>
  )
}

export function StudioActivityPageSkeleton() {
  return (
    <SkeletonScreen label="Loading studio activity" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <div className="skeleton-chip-row">
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
      </div>
      <section className="panel stack">
        <ActivityListSkeleton />
      </section>
    </SkeletonScreen>
  )
}

export function StudioAppointmentsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading appointments" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <AppointmentCardSkeleton />
      <AppointmentCardSkeleton />
      <AppointmentCardSkeleton />
    </SkeletonScreen>
  )
}

export function StudioAdminsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading admins" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <FormSkeleton fields={3} />
      <ClientListSkeleton count={2} />
    </SkeletonScreen>
  )
}

export function StudioSmsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading SMS log" className="studio-route-skeleton">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <div className="stack">
        <AppointmentCardSkeleton />
        <AppointmentCardSkeleton />
        <AppointmentCardSkeleton />
      </div>
    </SkeletonScreen>
  )
}
