'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatDate } from '@/lib/analytics'
import { formatPhoneDisplay } from '@/lib/phone'

export type ClientRow = {
  id: number
  displayName: string
  email?: string | null
  phone?: string | null
  smsOptIn?: boolean | null
  inviteAcceptedAt?: string | null
}

export function ClientsManager({ clients }: { clients: ClientRow[] }) {
  const router = useRouter()
  const [inviteUrl, setInviteUrl] = useState('')
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState<string>('')

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/studio/clients', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: form.get('displayName'),
        phone: form.get('phone'),
        email: form.get('email'),
        smsOptIn: form.get('smsOptIn') === 'on',
        sendSms: form.get('smsOptIn') === 'on',
      }),
    })
    const data = await response.json()
    if (!response.ok) {
      setMessage(data.error || 'Could not add client.')
      return
    }
    setInviteUrl(data.inviteUrl || '')
    setMessage(
      data.smsStatus
        ? `Client added. Invite SMS status: ${data.smsStatus}. Copy the link if you need a fallback.`
        : 'Client added. Copy the invite link to send it yourself.',
    )
    event.currentTarget.reset()
    router.refresh()
  }

  async function makeInvite(id: number, sendSms: boolean) {
    const response = await fetch(`/api/studio/clients/${id}/invite`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sendSms }),
    })
    const data = await response.json()
    if (!response.ok) {
      setMessage(data.error || 'Could not create invite.')
      return
    }
    setInviteUrl(data.inviteUrl)
    setMessage(sendSms ? `Invite created. SMS status: ${data.smsStatus}` : 'Invite link ready to copy.')
  }

  async function viewHistory(id: number) {
    const response = await fetch(`/api/studio/clients/${id}`, { credentials: 'include' })
    const data = await response.json()
    setHistory(
      (data.sets || [])
        .map((set: { title: string; completedAt: string }) => `${set.title} · ${formatDate(set.completedAt)}`)
        .join('\n') || 'No sets yet.',
    )
  }

  return (
    <div className="stack">
      <form className="panel stack" onSubmit={onCreate}>
        <h2>Add client</h2>
        <div className="field">
          <label htmlFor="displayName">Name</label>
          <input id="displayName" name="displayName" required />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" placeholder="(801) 555-1234" required />
        </div>
        <div className="field">
          <label htmlFor="email">Email (optional)</label>
          <input id="email" name="email" type="email" />
        </div>
        <label>
          <input type="checkbox" name="smsOptIn" defaultChecked /> SMS opt-in and text the invite
        </label>
        <button className="btn btn-primary" type="submit">
          Save client and send invite
        </button>
      </form>

      {message ? <p className="notice">{message}</p> : null}
      {inviteUrl ? (
        <div className="panel stack">
          <p className="meta">Invite link fallback</p>
          <input readOnly value={inviteUrl} aria-label="Invite link" />
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => navigator.clipboard.writeText(inviteUrl)}
          >
            Copy invite link
          </button>
        </div>
      ) : null}

      <div className="stack">
        {clients.map((client) => (
          <article className="panel stack" key={client.id}>
            <h3>{client.displayName}</h3>
            <p className="meta">
              {formatPhoneDisplay(client.phone) || 'No phone'}
              {client.email ? ` · ${client.email}` : ''}
              {` · SMS ${client.smsOptIn ? 'opted in' : 'off'}`}
            </p>
            <p className="meta">{client.inviteAcceptedAt ? 'Invite accepted' : 'Invite pending'}</p>
            <div className="chip-row">
              <button className="btn btn-primary" type="button" onClick={() => makeInvite(client.id, true)}>
                Text invite
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => makeInvite(client.id, false)}>
                Copy invite link
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => viewHistory(client.id)}>
                View history
              </button>
            </div>
          </article>
        ))}
      </div>
      {history ? (
        <pre className="panel" style={{ whiteSpace: 'pre-wrap' }}>
          {history}
        </pre>
      ) : null}
    </div>
  )
}
