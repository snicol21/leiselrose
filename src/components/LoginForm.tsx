'use client'

import { useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [backup, setBackup] = useState(false)
  const [channel, setChannel] = useState<'phone' | 'email'>('phone')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (!codeSent) return
    const input = document.getElementById('code')
    input?.focus()
  }, [codeSent])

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
    const nextEmail = String(form.get('email') || '')
    const response = await fetch('/api/auth/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(channel === 'email' ? { email: nextEmail } : { phone: nextPhone }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      setError(data.error || data.message || 'Could not send a sign-in code.')
      return
    }
    setPhone(nextPhone)
    setEmail(nextEmail)
    setCodeSent(true)
    setNotice(
      data.message ||
        (channel === 'email'
          ? 'If this email is on file, we sent a sign-in code.'
          : 'If this number is on file, we sent a sign-in code.'),
    )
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
        phone: channel === 'phone' ? phone : undefined,
        email: channel === 'email' ? email : undefined,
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
          {channel === 'phone' ? (
            <div className="field">
              <label htmlFor="phone">Phone number</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(801) 555-1234"
                enterKeyHint="send"
                required
              />
            </div>
          ) : (
            <div className="field">
              <label htmlFor="login-email">Email address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="you@example.com"
                enterKeyHint="send"
                required
              />
            </div>
          )}
          <button
            className="text-toggle"
            type="button"
            onClick={() => {
              setChannel((value) => (value === 'phone' ? 'email' : 'phone'))
              setError('')
            }}
          >
            {channel === 'phone' ? 'Use email instead' : 'Use phone number instead'}
          </button>
          {error ? <p className="error">{error}</p> : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? 'Sending…' : channel === 'email' ? 'Email me a code' : 'Text me a code'}
          </button>
        </form>
      ) : null}

      {!backup && codeSent ? (
        <form className="stack" onSubmit={verifyCode}>
          {notice ? <p className="notice">{notice}</p> : null}
          <div className="field">
            <label htmlFor="code">6-digit code</label>
            <div className="otp">
              <input
                id="code"
                name="code"
                className="otp-native"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                enterKeyHint="done"
                required
                autoFocus
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              <div className="otp-cells" aria-hidden="true">
                {Array.from({ length: 6 }, (_, index) => (
                  <span
                    key={index}
                    className={`otp-cell${code[index] ? ' is-filled' : ''}${code.length === index ? ' is-active' : ''}`}
                  >
                    {code[index] || ''}
                  </span>
                ))}
              </div>
            </div>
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
              setCode('')
            }}
          >
            {channel === 'email' ? 'Use a different email' : 'Use a different number'}
          </button>
        </form>
      ) : null}

      {backup ? (
        <form className="stack" onSubmit={adminLogin}>
          <p className="meta">Backup password sign-in for studio admins.</p>
          <div className="field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" enterKeyHint="next" required />
          </div>
          <div className="field">
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" enterKeyHint="done" required />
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
          setCode('')
        }}
      >
        {backup ? 'Use phone sign-in' : 'Backup password sign-in'}
      </button>
    </div>
  )
}
