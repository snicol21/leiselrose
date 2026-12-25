'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ActionIcon } from './ActionIcon'
import { EmptyState } from './EmptyState'
import { useToast } from './ToastProvider'
import { formatPhoneDisplay } from '@/lib/phone'
import { clientInviteStatusLabel } from '@/lib/invite-status'

export type ClientRow = {
  id: number
  displayName: string
  email?: string | null
  phone?: string | null
  smsOptIn?: boolean | null
  inviteAcceptedAt?: string | null
  accountEnabled?: boolean | null
  welcomeSentAt?: string | null
  firstSignedInAt?: string | null
  lastLoginAt?: string | null
}

export function ClientsManager({ clients }: { clients: ClientRow[] }) {
  const router = useRouter()
  const { showToast } = useToast()
  const [loginUrl, setLoginUrl] = useState('')
  const [message, setMessage] = useState('')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [emailOpen, setEmailOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [savingId, setSavingId] = useState<number | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating) return
    setCreating(true)
    const form = new FormData(event.currentTarget)
    const displayName = String(form.get('displayName') || '').trim()
    const phone = String(form.get('phone') || '').trim()
    const email = emailOpen ? String(form.get('email') || '').trim() : ''
    if (!phone && !email) {
      setCreating(false)
      setMessage('Add a phone number, or open email if this client has no phone.')
      return
    }
    const response = await fetch('/api/studio/clients', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName,
        phone,
        email,
        smsOptIn: form.get('smsOptIn') === 'on',
        sendSms: false,
      }),
    })
    const data = await response.json()
    setCreating(false)
    if (!response.ok) {
      setMessage(data.error || 'Could not add client.')
      return
    }
    setLoginUrl(data.inviteUrl || '')
    setMessage('Client added. Enable and send a welcome invite when you are ready.')
    showToast(`Client added · ${displayName}`)
    event.currentTarget.reset()
    setEmailOpen(false)
    router.refresh()
  }

  async function sendWelcomeInvite(id: number, name: string) {
    if (busyId) return
    setBusyId(id)
    const response = await fetch(`/api/studio/clients/${id}/welcome`, {
      method: 'POST',
      credentials: 'include',
    })
    const data = await response.json()
    setBusyId(null)
    if (!response.ok) {
      setMessage(data.error || 'Could not send the welcome invite.')
      return
    }
    setLoginUrl(data.welcomeMessage || '')
    const sent =
      data.channel === 'sms'
        ? `Welcome text sent to ${name}`
        : data.channel === 'email'
          ? `Welcome email sent to ${name}`
          : `Account enabled for ${name}`
    setMessage(data.note || sent)
    showToast(sent)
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
    showToast('Login link ready to copy')
  }

  return (
    <div className="stack">
      <form className="panel stack" onSubmit={onCreate}>
        <h2>Add client</h2>
        <div className="field">
          <label htmlFor="displayName">Name</label>
          <input id="displayName" name="displayName" autoComplete="name" enterKeyHint="next" required />
        </div>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="done" placeholder="(801) 555-1234" />
        </div>
        {emailOpen ? (
          <div className="field">
            <label htmlFor="email">Email address</label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" enterKeyHint="done" placeholder="client@example.com" />
            <button className="text-toggle" type="button" onClick={() => setEmailOpen(false)}>
              Hide email
            </button>
          </div>
        ) : (
          <button className="text-toggle" type="button" onClick={() => setEmailOpen(true)}>
            No phone? Add email instead
          </button>
        )}
        <label>
          <input type="checkbox" name="smsOptIn" defaultChecked /> SMS opt-in
        </label>
        <button className="btn btn-primary" type="submit" disabled={creating}>
          {creating ? 'Saving...' : 'Save client'}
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
        <EmptyState title="No clients yet" body="Add a client with a phone number to send the first invite." />
      ) : null}
      <div className="stack">
        {clients.map((client) => (
          <article className="panel stack" key={client.id}>
            <h3>
              <Link className="client-history-link" href={`/studio/clients/${client.id}`}>
                {client.displayName}
              </Link>
            </h3>
            <p className="meta">
              {formatPhoneDisplay(client.phone) || 'No phone'}
              {client.email ? ` · ${client.email}` : ''}
              {` · SMS ${client.smsOptIn ? 'opted in' : 'off'}`}
            </p>
            <p className="status-badge">{clientInviteStatusLabel(client)}</p>
            {editingId === client.id ? (
              <form
                className="stack"
                onSubmit={async (event) => {
                  event.preventDefault()
                  const form = new FormData(event.currentTarget)
                  if (savingId) return
                  setSavingId(client.id)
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
                  setSavingId(null)
                  if (!response.ok) {
                    setMessage(data.error || 'Could not update client.')
                    return
                  }
                  setEditingId(null)
                  setMessage('Client updated.')
                  showToast(`Client saved · ${client.displayName}`)
                  router.refresh()
                }}
              >
                <div className="field">
                  <label htmlFor={`edit-name-${client.id}`}>Name</label>
                  <input id={`edit-name-${client.id}`} name="displayName" autoComplete="name" defaultValue={client.displayName} required />
                </div>
                <div className="field">
                  <label htmlFor={`edit-phone-${client.id}`}>Phone number</label>
                  <input
                    id={`edit-phone-${client.id}`}
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    defaultValue={client.phone || ''}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`edit-email-${client.id}`}>Email address</label>
                  <input
                    id={`edit-email-${client.id}`}
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    defaultValue={client.email || ''}
                  />
                </div>
                <label>
                  <input type="checkbox" name="smsOptIn" defaultChecked={Boolean(client.smsOptIn)} /> SMS opt-in
                </label>
                <div className="chip-row">
                  <button className="btn btn-primary" type="submit" disabled={savingId === client.id}>
                    {savingId === client.id ? 'Saving...' : 'Save changes'}
                  </button>
                  <button className="btn btn-ghost" type="button" onClick={() => setEditingId(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
            <div className="chip-row">
              <button className="btn btn-ghost" type="button" onClick={() => setEditingId(client.id)}>
                <ActionIcon name="edit" />
                Edit client
              </button>
              <button
                className="btn btn-primary"
                type="button"
                disabled={busyId === client.id}
                onClick={() => sendWelcomeInvite(client.id, client.displayName)}
              >
                {busyId === client.id ? 'Sending...' : client.welcomeSentAt ? 'Resend Invite' : 'Enable & Send Welcome Invite'}
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => copyLoginLink(client.id)}>
                Copy login link
              </button>
              <Link className="btn btn-ghost" href={`/studio/clients/${client.id}`}>
                <ActionIcon name="history" />
                View history
              </Link>
              <Link className="btn btn-ghost" href={`/studio/clients/${client.id}/preview`}>
                <ActionIcon name="preview" />
                Preview as client
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
