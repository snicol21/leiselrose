'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { OtpRoseTrace, OtpSendVine } from '@/components/OtpRoseTrace'
import { PhoneInput } from '@/components/PhoneInput'
import { OTP_RESEND_COOLDOWN_MS } from '@/lib/constants'
import { refreshClientSession } from '@/lib/client-session'
import { defaultPostLoginPath, safeInternalPath } from '@/lib/safe-path'
import {
  OTP_REQUEST_TIMEOUT_MS,
  fetchWithTimeout,
  isTransportFailure,
  otpRequestErrorMessage,
  otpSentNotice,
  shouldRecoverOtpRequestOnResume,
  type LoginOtpChannel,
} from '@/lib/login-otp-client'
import './public-ux.css'

const RESEND_SECONDS = Math.round(OTP_RESEND_COOLDOWN_MS / 1000)
const OTP_MISMATCH_ERROR = "That code didn't match. Try again."

function otpErrorMessage(error: string | undefined) {
  if (!error || error === 'Could not sign in.') return OTP_MISMATCH_ERROR
  return error
}

type OtpFlight = {
  id: number
  startedAt: number
  phone: string
  email: string
  channel: LoginOtpChannel
  mode: 'request' | 'resend'
}

type OtpSendResult =
  | { type: 'response'; ok: boolean; data: { error?: string; message?: string } }
  | { type: 'transport' }

export function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [backup, setBackup] = useState(false)
  const [channel, setChannel] = useState<LoginOtpChannel>('phone')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [otpPlay, setOtpPlay] = useState(0)
  const [resendIn, setResendIn] = useState(0)
  const verifyLock = useRef(false)
  const otpFlight = useRef<OtpFlight | null>(null)
  const otpAbort = useRef<AbortController | null>(null)
  const otpSeq = useRef(0)

  useEffect(() => {
    if (!codeSent || pending) return
    const input = document.getElementById('code')
    input?.focus()
    const frame = window.requestAnimationFrame(() => setOtpPlay((current) => current + 1))
    return () => window.cancelAnimationFrame(frame)
  }, [codeSent, pending, error])

  useEffect(() => {
    if (resendIn <= 0) return
    const timer = window.setTimeout(() => setResendIn((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [resendIn])

  function finish(role?: string) {
    const fallback = defaultPostLoginPath(role)
    void refreshClientSession()
    router.push(safeInternalPath(searchParams.get('next'), fallback))
    router.refresh()
  }

  function clearOtpFlight(id?: number) {
    if (id != null && otpFlight.current?.id !== id) return
    otpFlight.current = null
    otpAbort.current = null
  }

  function abortOtpFlight() {
    otpAbort.current?.abort()
    clearOtpFlight()
  }

  const recoverOtpFlight = useCallback((flight: OtpFlight) => {
    if (otpFlight.current?.id !== flight.id) return
    otpAbort.current?.abort()
    otpFlight.current = null
    otpAbort.current = null
    setPending(false)
    setError('')
    setPhone(flight.phone)
    setEmail(flight.email)
    setCode('')
    if (flight.mode === 'request') setCodeSent(true)
    setResendIn(RESEND_SECONDS)
    setNotice(otpSentNotice(flight.channel, flight.mode === 'resend'))
  }, [])

  useEffect(() => {
    function onResume() {
      const flight = otpFlight.current
      if (!flight) return
      if (
        !shouldRecoverOtpRequestOnResume({
          startedAt: flight.startedAt,
          now: Date.now(),
          visibilityState: document.visibilityState,
        })
      ) {
        return
      }
      recoverOtpFlight(flight)
    }

    document.addEventListener('visibilitychange', onResume)
    window.addEventListener('pageshow', onResume)
    window.addEventListener('focus', onResume)
    return () => {
      document.removeEventListener('visibilitychange', onResume)
      window.removeEventListener('pageshow', onResume)
      window.removeEventListener('focus', onResume)
    }
  }, [recoverOtpFlight])

  async function sendCode(
    nextPhone: string,
    nextEmail: string,
    flightChannel: LoginOtpChannel,
  ): Promise<OtpSendResult> {
    const controller = new AbortController()
    otpAbort.current = controller
    try {
      const response = await fetchWithTimeout(
        '/api/auth/otp/request',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(flightChannel === 'email' ? { email: nextEmail } : { phone: nextPhone }),
          signal: controller.signal,
        },
        OTP_REQUEST_TIMEOUT_MS,
      )
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string }
      return { type: 'response', ok: response.ok, data }
    } catch (error) {
      if (isTransportFailure(error) || controller.signal.aborted) return { type: 'transport' }
      return { type: 'transport' }
    }
  }

  async function dispatchOtpRequest(flight: OtpFlight) {
    otpFlight.current = flight
    setPending(true)
    setError('')
    try {
      const result = await sendCode(flight.phone, flight.email, flight.channel)
      if (otpFlight.current?.id !== flight.id) return
      if (result.type === 'transport') {
        recoverOtpFlight(flight)
        return
      }
      if (!result.ok) {
        setError(otpRequestErrorMessage(result.data))
        return
      }
      setPhone(flight.phone)
      setEmail(flight.email)
      setCode('')
      if (flight.mode === 'request') setCodeSent(true)
      setResendIn(RESEND_SECONDS)
      setNotice(result.data.message || otpSentNotice(flight.channel, flight.mode === 'resend'))
      if (flight.mode === 'resend') document.getElementById('code')?.focus()
    } catch {
      if (otpFlight.current?.id === flight.id) recoverOtpFlight(flight)
    } finally {
      if (otpFlight.current?.id === flight.id) clearOtpFlight(flight.id)
      setPending(false)
    }
  }

  async function requestCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await dispatchOtpRequest({
      id: ++otpSeq.current,
      startedAt: Date.now(),
      phone: String(form.get('phone') || ''),
      email: String(form.get('email') || ''),
      channel,
      mode: 'request',
    })
  }

  async function resendCode() {
    if (pending || resendIn > 0) return
    await dispatchOtpRequest({
      id: ++otpSeq.current,
      startedAt: Date.now(),
      phone,
      email,
      channel,
      mode: 'resend',
    })
  }

  async function verifyCodeValue(rawCode: string) {
    const nextCode = rawCode.replace(/\D/g, '').slice(0, 6)
    if (nextCode.length !== 6 || verifyLock.current) return
    verifyLock.current = true
    setPending(true)
    setError('')
    try {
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
      if (!response.ok) {
        verifyLock.current = false
        setError(otpErrorMessage(data.error))
        setCode('')
        return
      }
      finish(data?.user?.role)
    } catch {
      verifyLock.current = false
      setError('Could not sign in.')
      setCode('')
    } finally {
      setPending(false)
    }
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
    try {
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
      if (!response.ok) {
        setError(data.error || 'Could not sign in.')
        return
      }
      finish(data?.user?.role)
    } catch {
      setError('Could not sign in.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="stack">
      {!backup && !codeSent ? (
        <form className="stack" onSubmit={requestCode}>
          {channel === 'phone' ? (
            <div className="field">
              <label htmlFor="phone">Phone number</label>
              <PhoneInput
                id="phone"
                name="phone"
                autoComplete="tel"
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
            {pending ? 'Sending...' : channel === 'email' ? 'Email me a code' : 'Text me a code'}
          </button>
          <OtpSendVine active={pending} />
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
                value={code}
                disabled={pending}
                onChange={(event) => updateCode(event.target.value)}
                onFocus={() => setOtpPlay((current) => current + 1)}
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
                    <OtpRoseTrace playId={otpPlay} delay={index * 120} />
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
            {pending ? 'Checking...' : 'Sign in'}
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
              abortOtpFlight()
              setPending(false)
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
            {pending ? 'Signing in...' : 'Sign in with password'}
          </button>
        </form>
      ) : null}

      <button
        className="btn btn-ghost"
        type="button"
        onClick={() => {
          abortOtpFlight()
          setPending(false)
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
