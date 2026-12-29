'use client'

import { useState, useSyncExternalStore } from 'react'
import {
  HOME_SCREEN_TIP_BODY,
  HOME_SCREEN_TIP_TITLE,
  readHomeScreenTipEnvironment,
  shouldShowHomeScreenTip,
} from '@/lib/home-screen-tip'

function subscribeHomeScreenTip() {
  return () => undefined
}

function homeScreenTipEligible() {
  return shouldShowHomeScreenTip(readHomeScreenTipEnvironment())
}

function homeScreenTipServerEligible() {
  return false
}

export function HomeScreenTip() {
  const eligible = useSyncExternalStore(
    subscribeHomeScreenTip,
    homeScreenTipEligible,
    homeScreenTipServerEligible,
  )
  const [dismissed, setDismissed] = useState(false)
  const [saving, setSaving] = useState(false)

  async function dismiss() {
    if (saving) return
    setSaving(true)
    setDismissed(true)
    try {
      await fetch('/api/account/home-screen-tip', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dismissed: true }),
      })
    } catch {
      // Keep the card hidden for this visit even if the preference save fails.
    }
  }

  if (!eligible || dismissed) return null

  return (
    <aside className="home-screen-tip" role="dialog" aria-labelledby="home-screen-tip-title" aria-describedby="home-screen-tip-body">
      <button className="home-screen-tip-close" type="button" aria-label="Close" onClick={() => void dismiss()}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
          <path
            d="M6 6l12 12M18 6 6 18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      <p id="home-screen-tip-title" className="home-screen-tip-title">
        {HOME_SCREEN_TIP_TITLE}
      </p>
      <p id="home-screen-tip-body" className="home-screen-tip-body">
        {HOME_SCREEN_TIP_BODY}
      </p>
      <button className="btn btn-ghost home-screen-tip-got-it" type="button" onClick={() => void dismiss()}>
        Got it
      </button>
    </aside>
  )
}
