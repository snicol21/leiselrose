'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatPhoneDisplay } from '@/lib/phone'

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

  async function onCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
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
    setMessage(response.ok ? 'Admin added. They can sign in with a texted code.' : data.error || 'Could not add admin.')
    if (response.ok) {
      event.currentTarget.reset()
      router.refresh()
    }
  }

  async function setRole(userId: number, role: 'admin' | 'client') {
    const response = await fetch('/api/studio/admins', {
      method: 'PATCH',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, role }),
    })
    const data = await response.json()
    setMessage(response.ok ? 'Role updated.' : data.error || 'Could not update role.')
    if (response.ok) router.refresh()
  }

  const staff = users.filter((user) => user.role === 'admin' || user.role === 'co_admin')
  const clients = users.filter((user) => user.role === 'client')

  return (
    <div className="stack">
      <form className="panel stack" onSubmit={onCreate}>
        <h2>Add admin</h2>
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
          <input id="email" name="email" type="email" />
        </div>
        <button className="btn btn-primary" type="submit">
          Save admin
        </button>
      </form>
      {message ? <p className="notice">{message}</p> : null}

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
              <button className="btn btn-ghost" type="button" onClick={() => setRole(user.id, 'client')}>
                Demote to client
              </button>
            )}
          </article>
        ))}
      </section>

      <section className="stack">
        <h2>Promote a client</h2>
        {clients.map((user) => (
          <article className="panel stack" key={user.id}>
            <h3>{user.displayName}</h3>
            <p className="meta">{formatPhoneDisplay(user.phone) || 'No phone'}</p>
            <button className="btn btn-primary" type="button" onClick={() => setRole(user.id, 'admin')}>
              Promote to admin
            </button>
          </article>
        ))}
      </section>
    </div>
  )
}
