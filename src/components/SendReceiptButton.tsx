'use client'

import { useState } from 'react'
import { ActionIcon } from './ActionIcon'
import { useToast } from './ToastProvider'
import { readStudioJson, studioHttpErrorMessage, studioNetworkErrorMessage } from '@/lib/studio-http'
import {
  receiptSmsButtonLabel,
  receiptSmsConfirmMessage,
  type StudioReceiptSmsState,
} from '@/lib/studio-receipt-sms-copy'

export function SendReceiptButton({
  setId,
  state,
}: {
  setId: number
  state: StudioReceiptSmsState
}) {
  const { showToast } = useToast()
  const [pending, setPending] = useState(false)
  const [previouslySent, setPreviouslySent] = useState(state.previouslySent)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  if (state.blockReason) {
    return (
      <div className="studio-set-receipt">
        <p className="meta">{state.blockReason}</p>
      </div>
    )
  }

  async function sendReceipt() {
    if (pending) return
    if (!window.confirm(receiptSmsConfirmMessage(state.firstName))) return
    setPending(true)
    setError('')
    try {
      const response = await fetch(`/api/studio/sets/${setId}/receipt`, {
        method: 'POST',
        credentials: 'include',
      })
      const data = await readStudioJson(response)
      setPending(false)
      if (!response.ok) {
        setError(studioHttpErrorMessage(response.status, data.error, 'Could not send the receipt SMS.'))
        return
      }
      const confirmation =
        typeof data.message === 'string' && data.message.trim()
          ? data.message
          : `Receipt sent to ${state.phoneDisplay}`
      setPreviouslySent(true)
      setMessage(confirmation)
      showToast(confirmation)
    } catch {
      setPending(false)
      setError(studioNetworkErrorMessage('Could not send the receipt SMS.'))
    }
  }

  return (
    <div className="studio-set-receipt">
      <button className="btn btn-ghost" type="button" disabled={pending} onClick={() => void sendReceipt()}>
        <ActionIcon name="send" />
        {pending ? 'Sending...' : receiptSmsButtonLabel(previouslySent)}
      </button>
      {message ? (
        <p className="notice" role="status" aria-live="polite">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  )
}
