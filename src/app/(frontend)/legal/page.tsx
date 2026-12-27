import type { Metadata } from 'next'
import { BackBreadcrumbBar } from '@/components/BackBreadcrumbBar'
import { LegalHashScroll } from '@/components/LegalHashScroll'
import { SITE_NAME } from '@/lib/site'
import './legal.css'

export const metadata: Metadata = {
  title: 'Legal',
  description:
    'Privacy, SMS, and terms for the invite-only Leisel Rose nail studio, including hands-only Lookbook photo permission.',
  openGraph: {
    title: `Legal · ${SITE_NAME}`,
    description:
      'Privacy, SMS, and terms for the invite-only Leisel Rose nail studio, including hands-only Lookbook photo permission.',
    url: '/legal',
    type: 'website',
    siteName: SITE_NAME,
  },
}

export default function LegalPage() {
  return (
    <article className="legal-page">
      <LegalHashScroll />
      <BackBreadcrumbBar currentLabel="Legal" fallbackHref="/" />
      <p className="kicker">Leisel Rose</p>
      <h1 className="page-title">Legal notes</h1>
      <p className="lede">
        A few simple notes about this invite-only nail studio site. Nothing here is meant to feel like a
        contract packet. It is just how Leisel Rose works.
      </p>
      <nav className="legal-jump" aria-label="Legal sections">
        <a href="#privacy">Privacy</a>
        <a href="#sms">SMS Policy</a>
        <a href="#terms">Terms</a>
      </nav>

      <section className="legal-section" aria-labelledby="privacy">
        <h2 id="privacy">Privacy Policy</h2>
        <p>
          Leisel Rose stores the details needed to run the studio: your first and last name, phone
          number, optional email, appointment history, and photos and records of your nail sets. If you
          heart a Lookbook set, the site may keep an optional anonymous browser cookie so that heart can
          stay with your visit.
        </p>
        <p>
          This information is only used to run Leisel Rose. It is never sold, and it is never shared
          with third-party marketers. Client names stay private and are never shown in the public Lookbook.
        </p>
      </section>

      <section className="legal-section" aria-labelledby="sms">
        <h2 id="sms">SMS Policy</h2>
        <p>
          Phone numbers are used for invite welcome texts, 6-digit sign-in codes, appointment reminders,
          and set receipts from <span className="legal-phone">+1 (855) 774-6139</span>. Message frequency varies by appointments.
          Message and data rates may apply.
        </p>
        <p>
          Reply <strong>STOP</strong> anytime to opt out, or <strong>HELP</strong> for help.
        </p>
      </section>

      <section className="legal-section" aria-labelledby="terms">
        <h2 id="terms">Terms & Photo Permission</h2>
        <p>
          Leisel Rose is an invite-only personal nail studio site. There is no public sign-up. Visiting
          the site means you are using a private studio space that Leisel shares with invited clients
          and anyone browsing the public Lookbook.
        </p>
        <p>
          <strong>Hands-only photo permission:</strong> Accepting an invite and visiting Leisel Rose
          gives permission for photos or short video clips of <strong>your hands and nails only</strong>{' '}
          (never your face, identity, or name) to be featured in the public Lookbook and site previews.
          Anyone can ask Leisel to remove a set from the public Lookbook at any time and she will take it down right away.
        </p>
        <p>Site photos and brand artwork belong to Leisel Rose.</p>
      </section>
    </article>
  )
}
