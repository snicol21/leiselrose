'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { OTP_RESEND_COOLDOWN_MS } from '@/lib/constants'
import './public-ux.css'

const RESEND_SECONDS = Math.round(OTP_RESEND_COOLDOWN_MS / 1000)
const OTP_MISMATCH_ERROR = "That code didn't match. Try again."

function otpErrorMessage(error: string | undefined) {
  if (!error || error === 'Could not sign in.') return OTP_MISMATCH_ERROR
  return error
}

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
  const [resendIn, setResendIn] = useState(0)
  const verifyLock = useRef(false)

  useEffect(() => {
    if (!codeSent || pending) return
    const input = document.getElementById('code')
    input?.focus()
  }, [codeSent, pending, error])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  function finish(role?: string) {
    const next = searchParams.get('next')
    if (next) router.push(next)
    else if (role === 'admin' || role === 'co_admin') router.push('/studio')
    else router.push('/my-nails')
    router.refresh()
  }

  async function sendCode(nextPhone: string, nextEmail: string) {
    const response = await fetch('/api/auth/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(channel === 'email' ? { email: nextEmail } : { phone: nextPhone }),
    })
    const data = await response.json().catch(() => ({}))
    return { response, data }
  }

  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const nextPhone = String(form.get('phone') || '')
    const nextEmail = String(form.get('email') || '')
    const { response, data } = await sendCode(nextPhone, nextEmail)
    setPending(false)
    if (!response.ok) {
      setError(data.error || data.message || 'Could not send a sign-in code.')
      return
    }
    setPhone(nextPhone)
    setEmail(nextEmail)
    setCode('')
    setCodeSent(true)
    setResendIn(RESEND_SECONDS)
    setNotice(
      data.message ||
        (channel === 'email'
          ? 'If this email is on file, we sent a sign-in code.'
          : 'If this number is on file, we sent a sign-in code.'),
    )
  }

  async function resendCode() {
    if (pending || resendIn > 0) return
    setPending(true)
    setError('')
    const { response, data } = await sendCode(phone, email)
    setPending(false)
    if (!response.ok) {
      setError(data.error || data.message || 'Could not send a sign-in code.')
      return
    }
    setCode('')
    setResendIn(RESEND_SECONDS)
    setNotice(
      data.message ||
        (channel === 'email'
          ? 'If this email is on file, we sent a new sign-in code.'
          : 'If this number is on file, we sent a new sign-in code.'),
    )
    document.getElementById('code')?.focus()
  }

  async function verifyCodeValue(rawCode: string) {
    const nextCode = rawCode.replace(/\D/g, '').slice(0, 6)
    if (nextCode.length !== 6 || verifyLock.current) return
    verifyLock.current = true
    setPending(true)
    setError('')
    const response = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        phone: channel === 'phone' ? phone : undefined,
        email: channel === 'email' ? email : undefined,
        code: nextCode,
      }),
    })
    const data = await response.json().catch(() => ({}))
    setPending(false)
    if (!response.ok) {
      verifyLock.current = false
      setError(otpErrorMessage(data.error))
      setCode('')
      return
    }
    finish(data?.user?.role)
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await verifyCodeValue(String(form.get('code') || code))
  }

  function updateCode(raw: string) {
    const next = raw.replace(/\D/g, '').slice(0, 6)
    setCode(next)
    if (next.length === 6) void verifyCodeValue(next)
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
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? 'Sending…' : channel === 'email' ? 'Email me a code' : 'Text me a code'}
          </button>
        </form>
      ) : null}

      {!backup && codeSent ? (
        <form className="stack" onSubmit={verifyCode}>
          {notice ? (
            <p className="notice" role="status" aria-live="polite">
              {notice}
            </p>
          ) : null}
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
                disabled={pending}
                onChange={(event) => updateCode(event.target.value)}
                onPaste={(event) => {
                  const pasted = event.clipboardData.getData('text')
                  const next = pasted.replace(/\D/g, '').slice(0, 6)
                  if (!next) return
                  event.preventDefault()
                  updateCode(next)
                }}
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
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? 'Checking…' : 'Sign in'}
          </button>
          <div className="otp-resend">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => void resendCode()}
              disabled={pending || resendIn > 0}
            >
              {resendIn > 0 ? `Resend code in ${resendIn}s` : 'Resend code'}
            </button>
          </div>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              setCodeSent(false)
              setNotice('')
              setCode('')
              setError('')
              setResendIn(0)
              verifyLock.current = false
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
          {error ? (
            <p className="error" role="alert">
              {error}
            </p>
          ) : null}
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
          setResendIn(0)
          verifyLock.current = false
        }}
      >
        {backup ? 'Use phone sign-in' : 'Backup password sign-in'}
      </button>
    </div>
  )
}
