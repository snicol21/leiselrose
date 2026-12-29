'use client'

import { useState } from 'react'
import { useToast } from './ToastProvider'
import { readStudioJson, studioHttpErrorMessage, studioNetworkErrorMessage } from '@/lib/studio-http'
import {
  STUDIO_TEST_SMS_SEND_LABELS,
  STUDIO_TEST_SMS_TEMPLATE_LABELS,
  STUDIO_TEST_SMS_TEMPLATES,
  type StudioTestSmsTemplate,
} from '@/lib/studio-test-sms-copy'

export function StudioTestSms({ phoneDisplay }: { phoneDisplay: string }) {
  const { showToast } = useToast()
  const [pending, setPending] = useState<StudioTestSmsTemplate | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function sendTemplate(template: StudioTestSmsTemplate) {
    if (pending) return
    setPending(template)
    setError('')
    try {
      const response = await fetch('/api/studio/sms/test', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template }),
      })
      const data = await readStudioJson(response)
      setPending(null)
      if (!response.ok) {
        setError(studioHttpErrorMessage(response.status, data.error, 'Could not send the test text.'))
        return
      }
      const confirmation =
        typeof data.message === 'string' && data.message.trim()
          ? data.message
          : `Sent to ${phoneDisplay}`
      setMessage(confirmation)
      showToast(confirmation)
    } catch {
      setPending(null)
      setError(studioNetworkErrorMessage('Could not send the test text.'))
    }
  }

  return (
    <div className="stack">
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
      {STUDIO_TEST_SMS_TEMPLATES.map((template) => (
        <section className="panel" key={template}>
          <h2>{STUDIO_TEST_SMS_TEMPLATE_LABELS[template]}</h2>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={Boolean(pending) || !phoneDisplay}
            onClick={() => void sendTemplate(template)}
          >
            {pending === template ? 'Sending...' : STUDIO_TEST_SMS_SEND_LABELS[template]}
          </button>
        </section>
      ))}
    </div>
  )
}
