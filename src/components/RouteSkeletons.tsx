import { Fragment } from 'react'
import {
  ActivityListSkeleton,
  AppointmentCardSkeleton,
  StudioAppointmentCardSkeleton,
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
  StudioHistoryTimelineSkeleton,
  StudioSetListSkeleton,
} from '@/components/Skeleton'
import { ActionIcon } from '@/components/ActionIcon'
import { LeiselRoseLogo } from '@/components/Logo'
import { VinePlaceholder } from '@/components/VinePlaceholder'
import {
  ABOUT_CLOSING_AFTER,
  ABOUT_CLOSING_BEFORE,
  ABOUT_CLOSING_LINK,
  ABOUT_EYEBROW,
  ABOUT_SECTIONS,
} from '@/lib/about-copy'
import '@/app/(frontend)/studio-track-c.css'
import '@/app/(frontend)/about/about.css'
import '@/app/(frontend)/legal/legal.css'
import '@/components/public-ux.css'
import '@/components/section-head.css'
import '@/components/rose-draw.css'
import setsStyles from './StudioSetsBrowser.module.css'
import earningsStyles from './StudioEarnings.module.css'

function HomeSectionSkeleton({
  title,
  seeAll = false,
  cards = 'strip',
}: {
  title: string
  seeAll?: boolean
  cards?: 'strip' | 'grid'
}) {
  return (
    <section className="section">
      <div className="section-heading">
        <div className="section-head">
          <h2 className="skeleton-copy">{title}</h2>
          {seeAll ? <span className="section-head-link skeleton-copy">See all</span> : null}
        </div>
        <VinePlaceholder />
      </div>
      {cards === 'strip' ? <PickStripSkeleton /> : <SetCardGridSkeleton />}
    </section>
  )
}

export function HomePageSkeleton() {
  return (
    <SkeletonScreen label="Loading home" className="skeleton-page">
      <section className="hero">
        <div>
          <p className="kicker skeleton-copy">Custom nail studio</p>
          <h1 className="skeleton-copy">Hand-painted nails, made just for you.</h1>
          <p className="lede skeleton-copy">
            Welcome to Leisel Rose. Custom Gel-X, builder gel, and fun hand-painted sets. Browse the
            lookbook for inspo, or sign in to view your nail history.
          </p>
          <div className="hero-actions">
            <span className="btn btn-primary skeleton-btn-mirror">Explore the lookbook</span>
            <span className="btn btn-ghost skeleton-btn-mirror">Client sign in</span>
          </div>
        </div>
        <div className="panel hero-emblem">
          <Skeleton className="skeleton-hero-logo" />
          <p className="meta skeleton-copy" style={{ textAlign: 'center', marginTop: 16 }}>
            Made from scratch, one set at a time.
          </p>
        </div>
      </section>
      <HomeSectionSkeleton title="Seasonal and holiday spotlight" seeAll />
      <HomeSectionSkeleton title="Leisel's picks" seeAll />
      <HomeSectionSkeleton title="Most loved" seeAll />
      <HomeSectionSkeleton title="Fresh from the studio" cards="grid" />
    </SkeletonScreen>
  )
}

export function LookbookPageSkeleton() {
  return (
    <SkeletonScreen label="Loading lookbook" className="lookbook-page skeleton-page">
      <header className="page-heading">
        <p className="kicker skeleton-copy">Public lookbook</p>
        <h1 className="page-title skeleton-copy">Finished sets</h1>
        <VinePlaceholder />
        <p className="lede skeleton-copy">
          Search by shape, length, technique, color, or vibe. Client names stay private.
        </p>
      </header>
      <LookbookBrowserSkeleton />
    </SkeletonScreen>
  )
}

export function LookbookBrowserSkeleton() {
  return (
    <div className="lookbook-browser">
      <LookbookFiltersSkeleton />
      <p className="lookbook-count skeleton-copy">Showing 24 of 76 sets</p>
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

function MyNailsTimelineCardSkeleton({
  title,
  media,
}: {
  title: string
  media: 'single' | 'thumbs'
}) {
  return (
    <article className="timeline-card">
      {media === 'thumbs' ? (
        <div className="history-thumbs card-media">
          <Skeleton className="skeleton-history-thumb" />
          <Skeleton className="skeleton-history-thumb" />
        </div>
      ) : (
        <div className="card-media photo-single">
          <Skeleton className="skeleton-card-photo card-photo" />
        </div>
      )}
      <h2 className="skeleton-copy">{title}</h2>
      <p className="meta skeleton-copy">Dec 30, 2026 · Almond · Medium · Gel-X</p>
      <p className="meta skeleton-copy">$55</p>
      <div className="chip-row client-set-actions">
        <span className="btn btn-primary skeleton-btn-mirror">
          <ActionIcon name="share" />
          Share
        </span>
        <span className="btn btn-ghost skeleton-btn-mirror">
          <ActionIcon name="history" />
          Open receipt
        </span>
      </div>
    </article>
  )
}

export function MyNailsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading your sets" className="skeleton-page">
      <div>
        <header className="page-heading">
          <p className="kicker skeleton-copy">Your Leisel Rose sets</p>
          <h1 className="page-title skeleton-copy">Hi Test</h1>
          <VinePlaceholder />
          <p className="lede skeleton-copy">
            These are your finished sets. Share them with friends, or browse the lookbook for inspiration
            for your next visit.
          </p>
        </header>
        <div className="hero-actions">
          <span className="btn btn-ghost skeleton-btn-mirror">Browse the lookbook</span>
        </div>
        <section className="panel stack referral-share-card">
          <p className="kicker skeleton-copy">Share the love</p>
          <h2 className="skeleton-copy">Refer a friend</h2>
          <p className="lede skeleton-copy">
            Love your nails? Share your personal link so a friend can request an invite from Leisel.
          </p>
          <span className="btn btn-primary referral-share-btn skeleton-btn-mirror">Share your invite</span>
        </section>
        <div className="timeline">
          <MyNailsTimelineCardSkeleton title="ITEST Private Receipt Set" media="single" />
          <MyNailsTimelineCardSkeleton title="ITEST Lookbook Clip" media="thumbs" />
          <MyNailsTimelineCardSkeleton title="ITEST Lookbook Almonds" media="single" />
        </div>
      </div>
    </SkeletonScreen>
  )
}

export function LoginPageSkeleton() {
  return (
    <SkeletonScreen label="Loading sign in" className="skeleton-page">
      <div className="auth-card panel">
        <LeiselRoseLogo size="hero" />
        <p className="kicker skeleton-copy">Invite-only</p>
        <h1 className="skeleton-copy">Sign in</h1>
        <VinePlaceholder />
        <p className="lede skeleton-copy">
          Enter your phone number and we will text a 6-digit sign-in code. You can use email instead if
          that is what the studio has on file. There is no public sign-up.
        </p>
        <div className="stack">
          <form className="stack">
            <div className="field">
              <label className="skeleton-copy" htmlFor="skeleton-phone">
                Phone number
              </label>
              <Skeleton className="skeleton-input" />
            </div>
            <span className="text-toggle skeleton-copy">Use email instead</span>
            <span className="btn btn-primary skeleton-btn-mirror">Text me a code</span>
          </form>
        </div>
        <p className="legal-notice">
          <span className="skeleton-copy">By signing in, you agree to our</span>{' '}
          <span className="skeleton-legal-link skeleton-copy">Terms</span>
          {', '}
          <span className="skeleton-legal-link skeleton-copy">Privacy</span>
          {', and '}
          <span className="skeleton-legal-link skeleton-copy">SMS policy</span>.
        </p>
      </div>
    </SkeletonScreen>
  )
}

export function InvitePageSkeleton() {
  return (
    <SkeletonScreen label="Loading invite" className="skeleton-page">
      <div className="auth-card panel">
        <LeiselRoseLogo size="hero" />
        <Skeleton className="skeleton-invite-welcome" />
        <p className="lede skeleton-copy">Sign in with the phone number or email Leisel has on file.</p>
        <div className="hero-actions">
          <span className="btn btn-primary skeleton-btn-mirror">Sign in</span>
        </div>
      </div>
    </SkeletonScreen>
  )
}

export function ReferPageSkeleton() {
  return (
    <SkeletonScreen label="Loading invite" className="skeleton-page">
      <div className="referral-invite-stage">
        <div className="auth-card panel referral-invite-panel">
          <LeiselRoseLogo size="hero" />
          <p className="kicker referral-invite-kicker skeleton-copy">Personal invite from Integration</p>
          <h1 className="skeleton-copy">Integration invited you to request a spot at Leisel Rose</h1>
          <VinePlaceholder />
          <p className="lede skeleton-copy">
            Share your name and phone number. Leisel will review the request and text you if she can take
            you on.
          </p>
          <form className="stack">
            <div className="name-fields">
              <div className="field">
                <label className="skeleton-copy" htmlFor="skeleton-first-name">
                  First name
                </label>
                <Skeleton className="skeleton-input" />
              </div>
              <div className="field">
                <label className="skeleton-copy" htmlFor="skeleton-last-name">
                  Last name
                </label>
                <Skeleton className="skeleton-input" />
              </div>
            </div>
            <div className="field">
              <label className="skeleton-copy" htmlFor="skeleton-referral-phone">
                Phone number
              </label>
              <Skeleton className="skeleton-input" />
            </div>
            <div className="field">
              <label className="skeleton-copy" htmlFor="skeleton-referral-note">
                Short note
              </label>
              <Skeleton className="skeleton-input skeleton-note" />
            </div>
            <div className="referral-honeypot" aria-hidden="true">
              <label htmlFor="skeleton-referral-website">Website</label>
              <Skeleton className="skeleton-input" />
            </div>
            <span className="btn btn-primary skeleton-btn-mirror">Request an invite</span>
            <p className="legal-notice">
              <span className="skeleton-copy">By requesting an invite, you agree to our</span>{' '}
              <span className="skeleton-legal-link skeleton-copy">Terms</span>
              {', '}
              <span className="skeleton-legal-link skeleton-copy">Privacy</span>
              {', and '}
              <span className="skeleton-legal-link skeleton-copy">SMS policy</span>
              {'. '}
              <span className="skeleton-copy">
                Accepting an invite includes hands-only Lookbook photo permission and SMS notices.
              </span>
            </p>
          </form>
        </div>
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
        {ABOUT_SECTIONS.map((section, index) =>
          index === 0 ? (
            <Fragment key={section.heading}>
              <header className="page-heading">
                <p className="kicker about-eyebrow skeleton-copy">{ABOUT_EYEBROW}</p>
                <h1 className="skeleton-copy">{section.heading}</h1>
                <VinePlaceholder />
              </header>
              <p className="about-body skeleton-copy">{section.body}</p>
            </Fragment>
          ) : (
            <section className="about-section" key={section.heading}>
              <h2 className="skeleton-copy">{section.heading}</h2>
              <VinePlaceholder />
              <p className="about-body skeleton-copy">{section.body}</p>
            </section>
          ),
        )}
        <p className="about-closing skeleton-copy">
          {ABOUT_CLOSING_BEFORE}
          <span>{ABOUT_CLOSING_LINK}</span>
          {ABOUT_CLOSING_AFTER}
        </p>
      </div>
    </SkeletonScreen>
  )
}

export function LegalPageSkeleton() {
  return (
    <SkeletonScreen label="Loading legal notes" className="legal-page skeleton-page">
      <header className="page-heading">
        <p className="kicker skeleton-copy">Leisel Rose</p>
        <h1 className="page-title skeleton-copy">Privacy policy</h1>
        <VinePlaceholder />
      </header>
      <div className="legal-jump">
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
        <Skeleton className="skeleton-btn" />
      </div>
      <section className="legal-section">
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-line" />
        <Skeleton className="skeleton-line" />
      </section>
    </SkeletonScreen>
  )
}

export function StudioHomeSkeleton() {
  return (
    <SkeletonScreen label="Loading studio home" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">Studio home</h1>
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
      <h1 className="page-title skeleton-copy">All sets</h1>
      <p className="lede skeleton-copy">Find any Lookbook set or paid visit, then open it to edit details, photos, and payment.</p>
      <div className="stack">
        <div className="studio-list-toolbar">
          <Skeleton className="skeleton-input" />
          <span className="btn btn-primary studio-create-cta skeleton-btn-mirror">+ Add set</span>
        </div>
        <div className={setsStyles.header}>
          <div className={setsStyles.metaRow}>
            <p className={`${setsStyles.count} skeleton-copy`}>Showing 8 of 8 sets</p>
            <div className={setsStyles.sort}>
              <span className={`${setsStyles.sortBtn} ${setsStyles.sortBtnActive} skeleton-btn-mirror`}>Newest</span>
              <span className={`${setsStyles.sortBtn} skeleton-btn-mirror`}>Most loved</span>
            </div>
          </div>
          <div className={setsStyles.filters}>
            <span className={`${setsStyles.filterChip} skeleton-btn-mirror`}>Needs photos</span>
            <span className={`${setsStyles.filterChip} skeleton-btn-mirror`}>Unpaid</span>
          </div>
        </div>
        <StudioSetListSkeleton />
      </div>
    </SkeletonScreen>
  )
}

export function StudioSetEditorSkeleton() {
  return (
    <SkeletonScreen label="Loading set editor" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">Edit finished set title for this visit</h1>
      <p className="lede skeleton-copy">Update the visit, photos, Lookbook visibility, and payment. Changes save to the live studio.</p>
      <div className="studio-set-actions">
        <span className="btn btn-primary skeleton-btn-mirror">Send receipt</span>
        <div className="studio-set-actions-row">
          <span className="btn btn-ghost skeleton-btn-mirror">Client history</span>
          <span className="btn btn-ghost skeleton-btn-mirror">Venmo</span>
        </div>
      </div>
      <FormSkeleton fields={6} />
    </SkeletonScreen>
  )
}

export function StudioClientsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading clients" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">Clients & invites</h1>
      <p className="lede skeleton-copy">Search by name, phone, or email. Add a client when you are ready to send an invite.</p>
      <div className="stack">
        <div className="studio-list-toolbar">
          <Skeleton className="skeleton-input" />
          <span className="btn btn-primary studio-create-cta skeleton-btn-mirror">+ Add client</span>
        </div>
        <ClientListSkeleton />
      </div>
    </SkeletonScreen>
  )
}

export function StudioClientHistorySkeleton() {
  return (
    <SkeletonScreen label="Loading client history" className="studio-route-skeleton skeleton-page">
      <p className="kicker skeleton-copy">Client history</p>
      <h1 className="page-title skeleton-copy">Client name</h1>
      <div className="client-contact">
        <p className="meta skeleton-copy">Phone</p>
        <p className="meta skeleton-copy">Email</p>
        <p className="meta skeleton-copy">SMS opted in</p>
      </div>
      <p className="status-badge skeleton-copy">Invite accepted</p>
      <div className="hero-actions">
        <span className="btn btn-primary skeleton-btn-mirror">+ Add set</span>
        <span className="btn btn-ghost skeleton-btn-mirror">Preview as client</span>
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
        <StudioHistoryTimelineSkeleton />
      </section>
    </SkeletonScreen>
  )
}

export function StudioActivityPageSkeleton() {
  return (
    <SkeletonScreen label="Loading studio activity" className="studio-route-skeleton skeleton-page">
      <div className="stack studio-activity-page">
        <div className="activity-card-head">
          <div>
            <div className="activity-title-row">
              <h1 className="page-title skeleton-copy">Studio activity</h1>
            </div>
            <p className="lede skeleton-copy">Invites, first sign-ins, reminder texts, appointments, and saved sets.</p>
          </div>
          <span className="btn btn-ghost skeleton-btn-mirror">Mark all read</span>
        </div>
        <div className="activity-filters">
          <span className="chip skeleton-btn-mirror">All</span>
          <span className="chip skeleton-btn-mirror">Clients</span>
          <span className="chip skeleton-btn-mirror">Appointments</span>
          <span className="chip skeleton-btn-mirror">Invites</span>
        </div>
        <section className="panel stack">
          <ActivityListSkeleton />
        </section>
      </div>
    </SkeletonScreen>
  )
}

export function StudioAppointmentsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading appointments" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">Appointments</h1>
      <p className="lede skeleton-copy">Add visits, send reminder texts, and link a finished nail set to a past appointment.</p>
      <div className="stack">
      <div className="studio-list-toolbar">
        <Skeleton className="skeleton-input" />
        <span className="btn btn-primary studio-create-cta skeleton-btn-mirror">+ Add appointment</span>
      </div>
      <section className="appointment-group">
        <h2 className="skeleton-copy">Upcoming</h2>
        <div className="appointment-day">
          <h3 className="appointment-day-label skeleton-copy">Today</h3>
          <StudioAppointmentCardSkeleton />
        </div>
        <div className="appointment-day">
          <h3 className="appointment-day-label skeleton-copy">Tomorrow</h3>
          <StudioAppointmentCardSkeleton />
          <StudioAppointmentCardSkeleton />
        </div>
      </section>
      </div>
    </SkeletonScreen>
  )
}

export function StudioAdminsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading admins" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">Admins</h1>
      <p className="lede skeleton-copy">Add another studio admin. You cannot demote yourself or the last admin. Rare role changes stay tucked under Manage role.</p>
      <div className="stack">
        <div className="studio-list-toolbar">
          <span className="btn btn-primary studio-create-cta skeleton-btn-mirror">+ Add admin</span>
        </div>
        <section className="stack">
          <h2 className="skeleton-copy">Admins</h2>
          <ClientListSkeleton count={2} />
        </section>
      </div>
    </SkeletonScreen>
  )
}

export function StudioSmsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading SMS log" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">SMS activity log</h1>
      <p className="lede skeleton-copy">Every outbound text is logged here for studio admins.</p>
      <p>
        <span className="btn btn-ghost skeleton-btn-mirror">Send me a test text</span>
      </p>
      <div className="studio-list-toolbar">
        <Skeleton className="skeleton-input" />
      </div>
      <div className="activity-filters">
        <span className="chip skeleton-btn-mirror">All</span>
        <span className="chip skeleton-btn-mirror">Invites</span>
        <span className="chip skeleton-btn-mirror">Login codes</span>
        <span className="chip skeleton-btn-mirror">Reminders</span>
        <span className="chip skeleton-btn-mirror">Receipts</span>
        <span className="chip skeleton-btn-mirror">Referrals</span>
      </div>
      <div className="sms-cards">
        <article className="sms-card">
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
        </article>
        <article className="sms-card">
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
        </article>
        <article className="sms-card">
          <Skeleton className="skeleton-line skeleton-line-lg" />
          <Skeleton className="skeleton-line" />
          <Skeleton className="skeleton-line" />
        </article>
      </div>
    </SkeletonScreen>
  )
}

const EARNINGS_STAT_LABELS = [
  'All-time received',
  'This month received',
  'All-time charged',
  'All-time tips',
] as const

function EarningsMonthSkeleton({ open = false }: { open?: boolean }) {
  return (
    <section className={`panel ${earningsStyles.month}`} aria-hidden="true">
      <div className={earningsStyles.summary}>
        <div className={earningsStyles.monthCopy}>
          <h2 className={`${earningsStyles.monthLabel} skeleton-copy`}>December 2026</h2>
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

export function StudioEarningsPageSkeleton() {
  return (
    <SkeletonScreen label="Loading earnings" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">Earnings</h1>
      <p className="lede skeleton-copy">Tap a set to open it.</p>
      <div className={`${earningsStyles.tileGrid} section`}>
        {EARNINGS_STAT_LABELS.map((label) => (
          <div className="panel stat" key={label} aria-hidden="true">
            <p className="meta skeleton-copy">{label}</p>
            <h2 className="skeleton-copy">
              <span className={earningsStyles.count}>
                <span className={earningsStyles.countSizer}>$000</span>
                <span className={earningsStyles.countLive}>$000</span>
              </span>
            </h2>
          </div>
        ))}
      </div>
      <div className={earningsStyles.chart} aria-hidden="true">
        {['July', 'August', 'September', 'October', 'November', 'December'].map((label) => (
          <div className={earningsStyles.chartCol} key={label}>
            <div className={earningsStyles.chartTrack}>
              <span
                className={earningsStyles.chartBar}
                style={{ ['--bar-scale' as string]: '1', animation: 'none' }}
              />
            </div>
            <span className={`${earningsStyles.chartLabel} skeleton-copy`}>{label}</span>
          </div>
        ))}
      </div>
      <div className={earningsStyles.months}>
        <EarningsMonthSkeleton open />
        <EarningsMonthSkeleton />
      </div>
    </SkeletonScreen>
  )
}

export function StudioSmsTestPageSkeleton() {
  return (
    <SkeletonScreen label="Loading test texts" className="studio-route-skeleton skeleton-page">
      <h1 className="page-title skeleton-copy">Send me a test text</h1>
      <p className="lede skeleton-copy">
        Send a client text to your own phone so you can check the invite, receipt, sign-in link, and
        reminder without messaging anyone else.
      </p>
      <p className="meta skeleton-copy">Texts go only to the studio phone.</p>
      <div className="stack">
        <span className="btn btn-primary skeleton-btn-mirror">Send invite text</span>
        <span className="btn btn-primary skeleton-btn-mirror">Send receipt text</span>
        <span className="btn btn-primary skeleton-btn-mirror">Send sign-in text</span>
        <span className="btn btn-primary skeleton-btn-mirror">Send reminder text</span>
      </div>
      <p className="section">
        <span className="btn btn-ghost skeleton-btn-mirror">Back to SMS activity log</span>
      </p>
    </SkeletonScreen>
  )
}
