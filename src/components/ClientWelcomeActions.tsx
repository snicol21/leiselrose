'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useToast } from './ToastProvider'
import { copyTextToClipboard } from '@/lib/studio-client-search'
import '@/app/(frontend)/studio-track-c.css'

export function ClientWelcomeActions({
  clientId,
  clientName,
  welcomeSentAt,
  accountEnabled,
}: {
  clientId: number
  clientName?: string
  welcomeSentAt?: string | null
  accountEnabled?: boolean | null
}) {
  const router = useRouter()
  const { showToast } = useToast()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [welcomeMessage, setWelcomeMessage] = useState('')
  const [sending, setSending] = useState(false)

  async function sendWelcomeInvite() {
    if (sending) return
    setSending(true)
    setError('')
    const response = await fetch(`/api/studio/clients/${clientId}/welcome`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    setSending(false)
    if (!response.ok) {
      setError(data.error || 'Could not send the welcome invite.')
      return
    }
    setWelcomeMessage(data.welcomeMessage || '')
    const sent =
      data.channel === 'sms'
        ? `Welcome text sent to ${clientName || 'client'}`
        : data.channel === 'email'
          ? `Welcome email sent to ${clientName || 'client'}`
          : `Account enabled for ${clientName || 'client'}`
    setMessage(data.note || sent)
    showToast(sent)
    router.refresh()
  }

  return (
    <div className="stack">
      <button
        className={`btn ${accountEnabled || welcomeSentAt ? 'btn-ghost' : 'btn-primary'}`}
        type="button"
        disabled={sending}
        onClick={() => void sendWelcomeInvite()}
      >
        {sending
          ? 'Sending...'
          : accountEnabled || welcomeSentAt
            ? 'Resend invite'
            : 'Enable & send welcome invite'}
      </button>
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="notice" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}
      {welcomeMessage ? (
        <div className="stack">
          <input readOnly value={welcomeMessage} aria-label="Welcome message" />
          <button
            className="btn btn-ghost"
            type="button"
            onClick={async () => {
              const copied = await copyTextToClipboard(welcomeMessage)
              if (copied) showToast('Welcome message copied.')
            }}
          >
            Copy message
          </button>
        </div>
      ) : null}
    </div>
  )
}
