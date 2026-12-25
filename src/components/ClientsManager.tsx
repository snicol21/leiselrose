'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { EmptyState } from './EmptyState'
import { formatDate } from '@/lib/analytics'
import { formatPhoneDisplay } from '@/lib/phone'
import { clientInviteStatus } from '@/lib/invite-status'

export type ClientRow = {
  id: number
  displayName: string
  email?: string | null
  phone?: string | null
  smsOptIn?: boolean | null
  inviteAcceptedAt?: string | null
  accountEnabled?: boolean | null
  welcomeSentAt?: string | null
}

export function ClientsManager({ clients }: { clients: ClientRow[] }) {
  const router = useRouter()
  const [loginUrl, setLoginUrl] = useState('')
  const [message, setMessage] = useState('')
  const [history, setHistory] = useState<string>('')
  const [editingId, setEditingId] = useState<number | null>(null)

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
        sendSms: false,
      }),
    })
    const data = await response.json()
    if (!response.ok) {
      setMessage(data.error || 'Could not add client.')
      return
    }
    setLoginUrl(data.inviteUrl || '')
    setMessage('Client added. Enable and send a welcome invite when you are ready.')
    event.currentTarget.reset()
    router.refresh()
  }

  async function sendWelcomeInvite(id: number) {
    const response = await fetch(`/api/studio/clients/${id}/welcome`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    if (!response.ok) {
      setMessage(data.error || 'Could not send the welcome invite.')
      return
    }
    setLoginUrl(data.welcomeMessage || '')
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

  async function copyLoginLink(id: number) {
    const response = await fetch(`/api/studio/clients/${id}/invite`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sendSms: false }),
    })
    const data = await response.json()
    if (!response.ok) {
      setMessage(data.error || 'Could not copy the login link.')
      return
    }
    setLoginUrl(data.inviteUrl)
    setMessage('Login link ready to copy.')
  }

  async function viewHistory(id: number) {
    const response = await fetch(`/api/studio/clients/${id}`, { credentials: 'include' })
    const data = await response.json()
    setHistory(
      (data.sets || [])
        .map(
          (set: { title: string; completedAt: string; technique?: string | null }) =>
            `${set.title} · ${formatDate(set.completedAt)}${set.technique ? ` · ${set.technique}` : ''}`,
        )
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
        <p className="meta">Add a phone number, an email address, or both.</p>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" placeholder="(801) 555-1234" />
        </div>
        <div className="field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" placeholder="client@example.com" />
        </div>
        <label>
          <input type="checkbox" name="smsOptIn" defaultChecked /> SMS opt-in
        </label>
        <button className="btn btn-primary" type="submit">
          Save client
        </button>
      </form>

      {message ? <p className="notice">{message}</p> : null}
      {loginUrl ? (
        <div className="panel stack">
          <p className="meta">Welcome message / login link</p>
          <input readOnly value={loginUrl} aria-label="Welcome message or login link" />
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => navigator.clipboard.writeText(loginUrl)}
          >
            Copy message
          </button>
        </div>
      ) : null}

      {!clients.length ? (
        <EmptyState title="No clients yet" body="Add a client with a phone number or email address to send the first invite." />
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
            <p className="status-badge">{clientInviteStatus(client)}</p>
            {editingId === client.id ? (
              <form
                className="stack"
                onSubmit={async (event) => {
                  event.preventDefault()
                  const form = new FormData(event.currentTarget)
                  const response = await fetch(`/api/studio/clients/${client.id}`, {
                    method: 'PATCH',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      displayName: form.get('displayName'),
                      phone: form.get('phone'),
                      email: form.get('email'),
                      smsOptIn: form.get('smsOptIn') === 'on',
                    }),
                  })
                  const data = await response.json()
                  if (!response.ok) {
                    setMessage(data.error || 'Could not update client.')
                    return
                  }
                  setEditingId(null)
                  setMessage('Client updated.')
                  router.refresh()
                }}
              >
                <div className="field">
                  <label htmlFor={`edit-name-${client.id}`}>Name</label>
                  <input id={`edit-name-${client.id}`} name="displayName" defaultValue={client.displayName} required />
                </div>
                <div className="field">
                  <label htmlFor={`edit-phone-${client.id}`}>Phone number</label>
                  <input
                    id={`edit-phone-${client.id}`}
                    name="phone"
                    type="tel"
                    defaultValue={client.phone || ''}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`edit-email-${client.id}`}>Email address</label>
                  <input
                    id={`edit-email-${client.id}`}
                    name="email"
                    type="email"
                    defaultValue={client.email || ''}
                  />
                </div>
                <label>
                  <input type="checkbox" name="smsOptIn" defaultChecked={Boolean(client.smsOptIn)} /> SMS opt-in
                </label>
                <div className="chip-row">
                  <button className="btn btn-primary" type="submit">
                    Save changes
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
            <div className="chip-row">
              <button className="btn btn-ghost" type="button" onClick={() => setEditingId(client.id)}>
                Edit client
              </button>
              <button
                className="btn btn-primary"
                type="button"
                onClick={() => sendWelcomeInvite(client.id)}
              >
                {client.welcomeSentAt ? 'Resend Invite' : 'Enable & Send Welcome Invite'}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => copyLoginLink(client.id)}>
                Copy login link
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
