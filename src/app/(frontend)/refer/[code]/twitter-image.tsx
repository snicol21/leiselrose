import { renderReferralOgImage } from '@/lib/referral-og'
import { loadReferralInvite } from '@/lib/referrals'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const alt = 'Personal invite to Leisel Rose'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function TwitterImage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const invite = await loadReferralInvite(code)
  return renderReferralOgImage(invite.active ? invite.firstName : null)
}
