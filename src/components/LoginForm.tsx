'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        identifier: form.get('identifier'),
        password: form.get('password'),
      }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data?.error || 'Could not sign in.')
      return
    }
    const role = data?.user?.role
    const next = searchParams.get('next')
    if (next) router.push(next)
    else if (role === 'admin' || role === 'co_admin') router.push('/studio')
    else router.push('/my-nails')
    router.refresh()
  }

  return (
    <form className="stack" onSubmit={onSubmit}>
      <div className="field">
        <label htmlFor="identifier">Phone number</label>
        <input
          id="identifier"
          name="identifier"
          type="text"
          inputMode="tel"
          autoComplete="tel"
          placeholder="(801) 555-1234"
          required
        />
        <p className="meta">Studio admins can also sign in with email.</p>
      </div>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error ? <p className="error">{error}</p> : null}
      <button className="btn btn-primary" type="submit" disabled={pending}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}
