import type { Metadata } from 'next'
import { BackBreadcrumbBar } from '@/components/BackBreadcrumbBar'
import { LeiselRoseLogo } from '@/components/Logo'
import { ReferralRequestForm } from '@/components/ReferralRequestForm'
import { getFirstName } from '@/lib/names'
import { getPayloadClient } from '@/lib/payload'
import { findReferrerByCode } from '@/lib/referrals'
import {
  REFERRAL_INACTIVE_LINK_MESSAGE,
  REFERRAL_INVITE_DESCRIPTION,
  referralInviteEyebrow,
  referralInviteTitle,
} from '@/lib/referral-share'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>
}): Promise<Metadata> {
  const { code } = await params
  const payload = await getPayloadClient()
  const referrer = await findReferrerByCode(payload, code)
  const firstName = referrer ? getFirstName(referrer) : ''
  if (!firstName) {
    return {
      title: 'Invite',
      description: REFERRAL_INVITE_DESCRIPTION,
      robots: { index: false, follow: false },
    }
  }

  const title = referralInviteTitle(firstName)
  return {
    title,
    description: REFERRAL_INVITE_DESCRIPTION,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description: REFERRAL_INVITE_DESCRIPTION,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: REFERRAL_INVITE_DESCRIPTION,
    },
  }
}

export default async function ReferPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const payload = await getPayloadClient()
  const referrer = await findReferrerByCode(payload, code)
  const referrerFirstName = referrer ? getFirstName(referrer) : ''

  if (!referrer || !referrerFirstName) {
    return (
      <>
        <BackBreadcrumbBar currentLabel="Invite" fallbackHref="/" />
        <div className="auth-card panel">
          <LeiselRoseLogo size="hero" />
          <p className="kicker">Invite-only</p>
          <h1>{REFERRAL_INACTIVE_LINK_MESSAGE}</h1>
          <p className="lede">Ask your friend for a fresh link, or sign in if you already have an invite.</p>
        </div>
      </>
    )
  }

  return (
    <>
      <BackBreadcrumbBar currentLabel="Request an invite" fallbackHref="/" />
      <div className="referral-invite-stage">
        <div className="auth-card panel referral-invite-panel">
          <LeiselRoseLogo size="hero" />
          <p className="kicker referral-invite-kicker">{referralInviteEyebrow(referrerFirstName)}</p>
          <h1>{referrerFirstName} invited you to request a spot at Leisel Rose</h1>
          <p className="lede">Share your name and phone number. Leisel will review the request and text you if she can take you on.</p>
          <ReferralRequestForm code={code} referrerFirstName={referrerFirstName} />
        </div>
      </div>
    </>
  )
}
