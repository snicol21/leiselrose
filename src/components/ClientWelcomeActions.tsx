'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useToast } from './ToastProvider'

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
  const [welcomeMessage, setWelcomeMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function sendWelcomeInvite() {
    if (pending) return
    setPending(true)
    const response = await fetch(`/api/studio/clients/${clientId}/welcome`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    setPending(false)
    if (!response.ok) {
      setMessage(data.error || 'Could not send the welcome invite.')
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
      <button className="btn btn-primary" type="button" disabled={pending} onClick={() => void sendWelcomeInvite()}>
        {pending ? 'Sending...' : accountEnabled || welcomeSentAt ? 'Resend Invite' : 'Enable & Send Welcome Invite'}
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
