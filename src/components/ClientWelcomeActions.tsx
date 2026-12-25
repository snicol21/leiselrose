'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export function ClientWelcomeActions({
  clientId,
  welcomeSentAt,
  accountEnabled,
}: {
  clientId: number
  welcomeSentAt?: string | null
  accountEnabled?: boolean | null
}) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [welcomeMessage, setWelcomeMessage] = useState('')

  async function sendWelcomeInvite() {
    const response = await fetch(`/api/studio/clients/${clientId}/welcome`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    if (!response.ok) {
      setMessage(data.error || 'Could not send the welcome invite.')
      return
    }
    setWelcomeMessage(data.welcomeMessage || '')
    setMessage(
      data.note ||
        (data.channel === 'sms'
          ? `Welcome invite ${data.deliveryStatus}.`
          : data.channel === 'email'
            ? `Welcome email ${data.deliveryStatus}.`
            : 'Account enabled.'),
    )
    router.refresh()
  }

  return (
    <div className="stack">
      <button className="btn btn-primary" type="button" onClick={() => void sendWelcomeInvite()}>
        {accountEnabled || welcomeSentAt ? 'Resend Invite' : 'Enable & Send Welcome Invite'}
      </button>
      {message ? <p className="notice">{message}</p> : null}
      {welcomeMessage ? (
        <div className="stack">
          <input readOnly value={welcomeMessage} aria-label="Welcome message" />
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => navigator.clipboard.writeText(welcomeMessage)}
          >
            Copy message
          </button>
        </div>
      ) : null}
    </div>
  )
}
