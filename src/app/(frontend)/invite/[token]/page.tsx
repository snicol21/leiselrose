import type { Metadata } from 'next'
import Link from 'next/link'
import { InviteWelcome } from '@/components/InviteWelcome'
import { LeiselRoseLogo } from '@/components/Logo'
import { invitationPreviewMetadata } from '@/lib/og-share'

export const metadata: Metadata = invitationPreviewMetadata('/login')

export default function InvitePage() {
  return (
    <div className="auth-card panel">
      <LeiselRoseLogo size="hero" />
      <InviteWelcome />
      <p className="lede">Sign in with the phone number or email Leisel has on file.</p>
      <div className="hero-actions">
        <Link className="btn btn-primary" href="/login">
          Sign in
        </Link>
      </div>
    </div>
  )
}
