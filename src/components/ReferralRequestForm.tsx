'use client'

import { useState } from 'react'
import { LegalConsentNote } from '@/components/LegalConsentNote'
import { REFERRAL_NOTE_MAX_LENGTH } from '@/lib/constants'
import { REFERRAL_SENT_MESSAGE } from '@/lib/referral-share'

export function ReferralRequestForm({
  code,
  referrerFirstName,
}: {
  code: string
  referrerFirstName: string
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    setPending(true)
    setError('')
    const response = await fetch('/api/referrals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        firstName: form.get('firstName'),
        lastName: form.get('lastName'),
        phone: form.get('phone'),
        note: form.get('note'),
        website: form.get('website'),
      }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not send that request.')
      return
    }
    setSent(true)
  }

  if (sent) {
    return (
      <p className="notice" role="status" aria-live="polite">
        {REFERRAL_SENT_MESSAGE}
      </p>
    )
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <div className="name-fields">
        <div className="field">
          <label htmlFor="referral-first-name">First name</label>
          <input
            id="referral-first-name"
            name="firstName"
            autoComplete="given-name"
            enterKeyHint="next"
            required
          />
        </div>
        <div className="field">
          <label htmlFor="referral-last-name">Last name</label>
          <input id="referral-last-name" name="lastName" autoComplete="family-name" enterKeyHint="next" />
        </div>
      </div>
      <div className="field">
        <label htmlFor="referral-phone">Phone number</label>
        <input
          id="referral-phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          enterKeyHint="next"
          placeholder="(801) 555-1234"
          required
        />
      </div>
      <div className="field">
        <label htmlFor="referral-note">Short note</label>
        <textarea
          id="referral-note"
          name="note"
          rows={3}
          maxLength={REFERRAL_NOTE_MAX_LENGTH}
          placeholder={`How do you know ${referrerFirstName} or what style are you hoping for?`}
        />
      </div>
      <div className="referral-honeypot" aria-hidden="true">
        <label htmlFor="referral-website">Website</label>
        <input id="referral-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? 'Sending...' : 'Request an invite'}
      </button>
      <LegalConsentNote
        lead="By requesting an invite, you agree to our"
        extra="Accepting an invite includes hands-only Lookbook photo permission and SMS notices."
      />
    </form>
  )
}
