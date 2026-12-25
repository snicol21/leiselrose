'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { RoleSettings } from './RoleSettings'
import { formatPhoneDisplay } from '@/lib/phone'
import '@/app/(frontend)/studio-track-c.css'

export type TeamRow = {
  id: number
  displayName: string
  phone?: string | null
  email?: string | null
  role: 'admin' | 'co_admin' | 'client'
}

export function AdminsManager({ users, currentUserId }: { users: TeamRow[]; currentUserId: number }) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const formEl = event.currentTarget
    const form = new FormData(formEl)
    setSaving(true)
    setError('')
    const response = await fetch('/api/studio/admins', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: form.get('displayName'),
        phone: form.get('phone'),
        email: form.get('email'),
      }),
    })
    const data = await response.json()
    setSaving(false)
    if (!response.ok) {
      setError(data.error || 'Could not add admin.')
      setMessage('')
      return
    }
    setMessage('Admin added. They can sign in with a texted code.')
    formEl.reset()
    router.refresh()
  }

  const staff = users.filter((user) => user.role === 'admin' || user.role === 'co_admin')

  return (
    <div className="stack">
      <form className="panel stack" onSubmit={onCreate}>
        <h2>Add admin</h2>
        <div className="field">
          <label htmlFor="displayName">Name</label>
          <input id="displayName" name="displayName" autoComplete="name" enterKeyHint="next" required />
        </div>
        <p className="meta">Add a phone number, an email address, or both.</p>
        <div className="field">
          <label htmlFor="phone">Phone number</label>
          <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="next" placeholder="(801) 555-1234" />
        </div>
        <div className="field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" enterKeyHint="done" />
        </div>
        <button className="btn btn-primary" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save admin'}
        </button>
      </form>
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

      <section className="stack">
        <h2>Admins</h2>
        {staff.map((user) => (
          <article className="panel stack" key={user.id}>
            <h3>{user.displayName}</h3>
            <p className="meta">
              {formatPhoneDisplay(user.phone) || 'No phone'} · {user.role === 'co_admin' ? 'Admin' : 'Admin'}
            </p>
            {user.id === currentUserId ? (
              <p className="meta">This is you. You cannot demote yourself.</p>
            ) : (
              <RoleSettings userId={user.id} displayName={user.displayName} action="demote" />
            )}
          </article>
        ))}
      </section>
    </div>
  )
}
