import { NextResponse } from 'next/server'
import { jsonError } from './http'
import { approveReferral, declineReferral } from './referrals'
import { requireStaffReferralRequest } from './studio-route'

export async function postReferralReview(
  params: Promise<{ id: string }>,
  action: 'approve' | 'decline',
) {
  const staff = await requireStaffReferralRequest(params)
  if (staff.error || staff.referralId == null || !staff.payload || !staff.user) {
    return staff.error || jsonError('Referral not found.', 404)
  }

  const review = { payload: staff.payload, referralId: staff.referralId, reviewer: staff.user }
  if (action === 'approve') {
    const approved = await approveReferral(review)
    if (!approved.ok) return jsonError(approved.error, approved.status)
    return NextResponse.json({
      ok: true,
      clientId: approved.client.id,
      message: approved.message,
    })
  }

  const declined = await declineReferral(review)
  if (!declined.ok) return jsonError(declined.error, declined.status)
  return NextResponse.json({ ok: true, message: declined.message })
}
