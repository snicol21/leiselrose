'use client'

import { useState } from 'react'
import { CrossingRoses } from './CrossingRoses'
import { useToast } from './ToastProvider'
import { copyTextToClipboard } from '@/lib/studio-client-search'
import { REFERRAL_SHARE_TEXT, referralShareUrl } from '@/lib/referral-share'

export function ReferralShareCard({ code }: { code: string }) {
  const { showToast } = useToast()
  const [busy, setBusy] = useState(false)

  async function shareReferral() {
    if (busy) return
    setBusy(true)
    const url = referralShareUrl(code, window.location.origin)
    const shareText = `${REFERRAL_SHARE_TEXT} ${url}`
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Leisel Rose',
          text: shareText,
          url,
        })
        setBusy(false)
        return
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setBusy(false)
        return
      }
    }

    const copied = await copyTextToClipboard(url)
    setBusy(false)
    if (copied) {
      showToast('Referral link copied')
      return
    }
    showToast('Copy this referral link from the address bar.')
  }

  return (
    <section className="panel stack referral-share-card">
      <p className="kicker">Share the love</p>
      <CrossingRoses />
      <h2>Refer a friend</h2>
      <p className="lede">Love your nails? Share your personal link so a friend can request an invite from Leisel.</p>
      <button className="btn btn-primary referral-share-btn" type="button" onClick={() => void shareReferral()} disabled={busy}>
        {busy ? 'Sharing...' : 'Share your invite'}
      </button>
    </section>
  )
}
