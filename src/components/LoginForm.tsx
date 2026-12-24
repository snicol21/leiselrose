'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [backup, setBackup] = useState(false)
  const [phone, setPhone] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)

  function finish(role?: string) {
    const next = searchParams.get('next')
    if (next) router.push(next)
    else if (role === 'admin' || role === 'co_admin') router.push('/studio')
    else router.push('/my-nails')
    router.refresh()
  }

  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const nextPhone = String(form.get('phone') || '')
    const response = await fetch('/api/auth/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: nextPhone }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    setPhone(nextPhone)
    setCodeSent(true)
    setNotice(data.message || 'If this number is on file, we sent a sign-in code.')
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        phone,
        code: form.get('code'),
      }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not sign in.')
      return
    }
    finish(data?.user?.role)
  }

  async function adminLogin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        email: form.get('email'),
        password: form.get('password'),
      }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || 'Could not sign in.')
      return
    }
    finish(data?.user?.role)
  }

  return (
    <div className="stack">
      {!backup && !codeSent ? (
        <form className="stack" onSubmit={requestCode}>
          <div className="field">
            <label htmlFor="phone">Phone number</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(801) 555-1234"
              required
            />
          </div>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? 'Sending…' : 'Text me a code'}
          </button>
        </form>
      ) : null}

      {!backup && codeSent ? (
        <form className="stack" onSubmit={verifyCode}>
          {notice ? <p className="notice">{notice}</p> : null}
          <div className="field">
            <label htmlFor="code">6-digit code</label>
            <input
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
            />
          </div>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? 'Checking…' : 'Sign in'}
          </button>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              setCodeSent(false)
              setNotice('')
            }}
          >
            Use a different number
          </button>
        </form>
      ) : null}

      {backup ? (
        <form className="stack" onSubmit={adminLogin}>
          <p className="meta">Backup password sign-in for studio admins.</p>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? 'Signing in…' : 'Sign in with password'}
          </button>
        </form>
      ) : null}

      <button
        className="btn btn-ghost"
        type="button"
        onClick={() => {
          setBackup((value) => !value)
          setError('')
          setCodeSent(false)
        }}
      >
        {backup ? 'Use phone sign-in' : 'Backup password sign-in'}
      </button>
    </div>
  )
}
