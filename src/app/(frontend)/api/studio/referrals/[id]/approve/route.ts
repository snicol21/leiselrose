import { postReferralReview } from '@/lib/referral-review-route'

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return postReferralReview(params, 'approve')
}
