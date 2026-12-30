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
import { VinePlaceholder } from '@/components/SectionHeading'
import '@/app/(frontend)/studio-track-c.css'
import '@/app/(frontend)/about/about.css'
import '@/app/(frontend)/legal/legal.css'
import '@/components/public-ux.css'
import '@/components/section-head.css'
import '@/components/rose-draw.css'

function HomeSectionSkeleton({ cards = 'strip' }: { cards?: 'strip' | 'grid' }) {
  return (
    <section className="section">
      <div className="section-head">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
      </div>
      <VinePlaceholder />
      {cards === 'strip' ? <PickStripSkeleton /> : <SetCardGridSkeleton />}
    </section>
  )
}

export function HomePageSkeleton() {
  return (
    <SkeletonScreen label="Loading home" className="skeleton-page">
      <section className="hero">
        <div>
          <Skeleton className="skeleton-line skeleton-line-sm" />
          <Skeleton className="skeleton-title skeleton-hero-title" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
          <div className="hero-actions">
            <Skeleton className="skeleton-btn" />
            <Skeleton className="skeleton-btn" />
          </div>
        </div>
        <Skeleton className="skeleton-hero-emblem" />
      </section>
      <HomeSectionSkeleton />
      <HomeSectionSkeleton />
      <HomeSectionSkeleton />
      <HomeSectionSkeleton cards="grid" />
    </SkeletonScreen>
  )
}

export function LookbookPageSkeleton() {
  return (
    <SkeletonScreen label="Loading lookbook" className="lookbook-page skeleton-page">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title skeleton-lookbook-title" />
      <VinePlaceholder />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <LookbookBrowserSkeleton />
    </SkeletonScreen>
  )
}

export function LookbookBrowserSkeleton() {
  return (
    <div className="lookbook-browser">
      <LookbookFiltersSkeleton />
      <div className="lookbook-sort-row">
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <div className="skeleton-chip-row">
          <Skeleton className="skeleton-chip" />
          <Skeleton className="skeleton-chip" />
        </div>
      </div>
      <SetCardGridSkeleton />
    </div>
  )
}

export function DetailRouteSkeleton() {
  return (
    <SkeletonScreen label="Loading set" className="skeleton-page">
      <DetailPageSkeleton />
    </SkeletonScreen>
  )
}

export function ReceiptRouteSkeleton() {
  return (
    <SkeletonScreen label="Loading receipt" className="skeleton-page">
      <ReceiptSkeleton />
    </SkeletonScreen>
  )
}

export function MyNailsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading your sets" className="skeleton-page">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title skeleton-lookbook-title" />
      <VinePlaceholder />
      <Skeleton className="skeleton-welcome-stroke" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
      </div>
      <div className="panel stack referral-share-card">
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-crossing-roses" />
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
      </div>
      <TimelineSkeleton />
    </SkeletonScreen>
  )
}

export function LoginPageSkeleton() {
  return (
    <SkeletonScreen label="Loading sign in" className="skeleton-page">
      <div className="auth-card panel">
        <Skeleton className="skeleton-logo" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-title" />
        <VinePlaceholder />
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-line" />
        <FormSkeleton fields={1} />
        <Skeleton className="skeleton-line skeleton-line-sm" />
      </div>
    </SkeletonScreen>
  )
}

export function InvitePageSkeleton() {
  return (
    <SkeletonScreen label="Loading invite" className="skeleton-page">
      <div className="auth-card panel">
        <Skeleton className="skeleton-logo" />
        <Skeleton className="skeleton-invite-welcome" />
        <Skeleton className="skeleton-line" />
        <div className="hero-actions">
          <Skeleton className="skeleton-btn" />
        </div>
      </div>
    </SkeletonScreen>
  )
}

export function ReferPageSkeleton() {
  return (
    <SkeletonScreen label="Loading invite" className="skeleton-page">
      <div className="auth-card panel referral-invite-panel">
        <Skeleton className="skeleton-logo" />
        <Skeleton className="skeleton-crossing-roses" />
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-title" />
        <VinePlaceholder />
        <Skeleton className="skeleton-line" />
        <FormSkeleton fields={2} />
      </div>
    </SkeletonScreen>
  )
}

export function AboutPageSkeleton() {
  return (
    <SkeletonScreen label="Loading about" className="about-page skeleton-page">
      <div className="about-hero">
        <Skeleton className="skeleton-about-portrait" />
      </div>
      <div className="about-copy">
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-title" />
        <VinePlaceholder />
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-about-story" />
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <VinePlaceholder />
        <div className="skeleton-chip-row">
          <Skeleton className="skeleton-chip" />
          <Skeleton className="skeleton-chip" />
          <Skeleton className="skeleton-chip" />
          <Skeleton className="skeleton-chip" />
          <Skeleton className="skeleton-chip" />
        </div>
        <div className="about-actions">
          <Skeleton className="skeleton-btn" />
        </div>
      </div>
    </SkeletonScreen>
  )
}

export function LegalPageSkeleton() {
  return (
    <SkeletonScreen label="Loading legal notes" className="legal-page skeleton-page">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title" />
      <VinePlaceholder />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <div className="legal-jump">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      {['privacy', 'sms', 'terms'].map((id) => (
        <section className="legal-section" key={id}>
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <VinePlaceholder />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
        </section>
      ))}
    </SkeletonScreen>
  )
}

export function StudioHomeSkeleton() {
  return (
    <SkeletonScreen label="Loading studio home" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <section className="panel stack studio-activity">
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line" />
        <ActivityListSkeleton count={4} />
      </section>
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      <section className="section">
        <div className="section-head">
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <Skeleton className="skeleton-line skeleton-line-sm" />
        </div>
        <StatGridSkeleton count={4} />
      </section>
      <StatGridSkeleton count={4} />
      <section className="section">
        <div className="section-head">
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <Skeleton className="skeleton-line skeleton-line-sm" />
        </div>
        <StudioSetListSkeleton count={5} />
      </section>
      <section className="section">
        <div className="section-head">
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <Skeleton className="skeleton-line skeleton-line-sm" />
        </div>
        <StudioSetListSkeleton />
      </section>
    </SkeletonScreen>
  )
}

export function StudioSetsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading sets" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <div className="studio-list-toolbar">
        <Skeleton className="skeleton-input" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
      </div>
      <div className="skeleton-chip-row">
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
      </div>
      <StudioSetListSkeleton />
    </SkeletonScreen>
  )
}

export function StudioSetEditorSkeleton() {
  return (
    <SkeletonScreen label="Loading set editor" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      <FormSkeleton fields={6} />
    </SkeletonScreen>
  )
}

export function StudioClientsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading clients" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <div className="studio-list-toolbar">
        <Skeleton className="skeleton-input" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
      </div>
      <ClientListSkeleton />
    </SkeletonScreen>
  )
}

export function StudioClientHistorySkeleton() {
  return (
    <SkeletonScreen label="Loading client history" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <Skeleton className="skeleton-chip" />
      <div className="hero-actions">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      <StatGridSkeleton count={3} />
      <section className="section">
        <Skeleton className="skeleton-line skeleton-line-lg" />
        <Skeleton className="skeleton-line" />
        <AppointmentCardSkeleton />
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
    <SkeletonScreen label="Loading studio activity" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <div className="skeleton-chip-row">
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
      </div>
      <section className="panel stack">
        <Skeleton className="skeleton-line skeleton-line-sm" />
        <ActivityListSkeleton />
      </section>
    </SkeletonScreen>
  )
}

export function StudioAppointmentsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading appointments" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <div className="studio-list-toolbar">
        <Skeleton className="skeleton-input" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
      </div>
      <Skeleton className="skeleton-line skeleton-line-lg" />
      <AppointmentCardSkeleton />
      <AppointmentCardSkeleton />
      <AppointmentCardSkeleton />
    </SkeletonScreen>
  )
}

export function StudioAdminsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading admins" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-btn skeleton-btn-block" />
      <Skeleton className="skeleton-line skeleton-line-lg" />
      <ClientListSkeleton count={2} />
    </SkeletonScreen>
  )
}

export function StudioSmsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading SMS log" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-btn" />
      <Skeleton className="skeleton-input" />
      <div className="skeleton-chip-row">
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
        <Skeleton className="skeleton-chip" />
      </div>
      <div className="stack">
        <AppointmentCardSkeleton />
        <AppointmentCardSkeleton />
        <AppointmentCardSkeleton />
      </div>
    </SkeletonScreen>
  )
}

export function StudioEarningsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading earnings" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <StatGridSkeleton count={4} />
      <div className="stack">
        <Skeleton className="skeleton-btn skeleton-btn-block" />
        <StudioSetListSkeleton count={4} />
      </div>
    </SkeletonScreen>
  )
}

export function StudioSmsTestPageSkeleton() {
  return (
    <SkeletonScreen label="Loading test texts" className="studio-route-skeleton skeleton-page">
      <Skeleton className="skeleton-title" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line" />
      <Skeleton className="skeleton-line skeleton-line-sm" />
      <div className="stack">
        <Skeleton className="skeleton-btn skeleton-btn-block" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
        <Skeleton className="skeleton-btn skeleton-btn-block" />
      </div>
      <Skeleton className="skeleton-btn" />
    </SkeletonScreen>
  )
}
