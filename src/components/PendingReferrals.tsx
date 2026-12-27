'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useToast } from './ToastProvider'
import { formatShortDate } from '@/lib/analytics'
import { composeFullName } from '@/lib/names'
import { formatPhoneDisplay } from '@/lib/phone'
import type { PendingReferralCard } from '@/lib/referral-share'

export function PendingReferrals({ referrals }: { referrals: PendingReferralCard[] }) {
  const router = useRouter()
  const { showToast } = useToast()
  const [busyId, setBusyId] = useState<number | null>(null)
  const [error, setError] = useState('')

  if (!referrals.length) return null

  async function review(id: number, action: 'approve' | 'decline', name: string) {
    if (busyId != null) return
    setBusyId(id)
    setError('')
    const response = await fetch(`/api/studio/referrals/${id}/${action}`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json().catch(() => ({}))
    setBusyId(null)
    if (!response.ok) {
      setError(data.error || 'Could not update that referral.')
      return
    }
    showToast(action === 'approve' ? `Invite sent to ${name}` : `Declined ${name}`)
    router.refresh()
  }

  return (
    <section className="stack pending-referrals">
      <div className="pending-referrals-head">
        <h2>Pending referrals</h2>
        <span className="status-badge pending-referrals-count">{referrals.length}</span>
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {referrals.map((referral) => {
        const name = composeFullName(referral.firstName, referral.lastName) || referral.firstName
        return (
          <article className="panel stack pending-referral-card" key={referral.id}>
            <h3>{name}</h3>
            <p className="meta">{formatPhoneDisplay(referral.phone)}</p>
            {referral.note ? <p className="pending-referral-note">{referral.note}</p> : null}
            <p className="meta">Referred by {referral.referrerName}</p>
            <p className="meta">{formatShortDate(referral.createdAt)}</p>
            <div className="pending-referral-actions">
              <button
                className="btn btn-primary"
                type="button"
                disabled={busyId != null}
                onClick={() => void review(referral.id, 'approve', name)}
              >
                {busyId === referral.id ? 'Saving...' : 'Approve & invite'}
              </button>
              <button
                className="btn btn-ghost"
                type="button"
                disabled={busyId != null}
                onClick={() => void review(referral.id, 'decline', name)}
              >
                Decline
              </button>
            </div>
          </article>
        )
      })}
    </section>
  )
}
