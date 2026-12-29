import { renderOgCard } from '@/lib/og-card'
import { REFERRAL_OG_TITLE } from '@/lib/og-share'
import { REFERRAL_INVITE_SUBTITLE } from '@/lib/referral-share'
import { loadReferralInvite } from '@/lib/referrals'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = "A friend thinks you'll love Leisel Rose"
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function TwitterImage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const invite = await loadReferralInvite(code)
  const firstName = invite.active ? invite.firstName : ''
  return renderOgCard({
    kind: 'referral',
    title: REFERRAL_OG_TITLE,
    subtitle: firstName ? `From ${firstName}` : REFERRAL_INVITE_SUBTITLE,
  })
}
