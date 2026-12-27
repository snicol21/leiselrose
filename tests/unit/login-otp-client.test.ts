import { readFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  OTP_REQUEST_RESUME_MS,
  OTP_REQUEST_TIMEOUT_MS,
  fetchWithTimeout,
  isTransportFailure,
  otpRequestErrorMessage,
  otpSentNotice,
  shouldRecoverOtpRequestOnResume,
} from '../../src/lib/login-otp-client'

const ROOT = path.resolve(__dirname, '../..')
const LOGIN_FORM = readFileSync(path.join(ROOT, 'src/components/LoginForm.tsx'), 'utf8')
const LOGIN_OTP_CLIENT = readFileSync(path.join(ROOT, 'src/lib/login-otp-client.ts'), 'utf8')

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('login OTP client recovery helpers', () => {
  it('keeps the privacy-preserving sent copy for phone and email', () => {
    expect(otpSentNotice('phone')).toBe('If this number is on file, we sent a sign-in code.')
    expect(otpSentNotice('email')).toBe('If this email is on file, we sent a sign-in code.')
    expect(otpSentNotice('phone', true)).toBe('If this number is on file, we sent a new sign-in code.')
    expect(otpSentNotice('email', true)).toBe('If this email is on file, we sent a new sign-in code.')
  })

  it('surfaces HTTP error copy instead of a generic transport fallback', () => {
    expect(otpRequestErrorMessage({ error: 'Too many requests. Try again later.' })).toBe(
      'Too many requests. Try again later.',
    )
    expect(otpRequestErrorMessage({ message: 'Email sign-in is unavailable.' })).toBe(
      'Email sign-in is unavailable.',
    )
    expect(otpRequestErrorMessage({})).toBe('Could not send a sign-in code.')
  })

  it('treats abort, timeout, and network failures as transport errors', () => {
    const abort = new Error('The operation was aborted.')
    abort.name = 'AbortError'
    const timeout = new Error('signal timed out')
    timeout.name = 'TimeoutError'
    expect(isTransportFailure(abort)).toBe(true)
    expect(isTransportFailure(timeout)).toBe(true)
    expect(isTransportFailure(new TypeError('Failed to fetch'))).toBe(true)
    expect(isTransportFailure(new TypeError('Load failed'))).toBe(true)
    expect(isTransportFailure(new Error('Could not send a sign-in code.'))).toBe(false)
  })

  it('recovers a visible in-flight code request after a couple of seconds', () => {
    const startedAt = 1_000
    expect(
      shouldRecoverOtpRequestOnResume({
        startedAt,
        now: startedAt + OTP_REQUEST_RESUME_MS - 1,
        visibilityState: 'visible',
      }),
    ).toBe(false)
    expect(
      shouldRecoverOtpRequestOnResume({
        startedAt,
        now: startedAt + OTP_REQUEST_RESUME_MS,
        visibilityState: 'hidden',
      }),
    ).toBe(false)
    expect(
      shouldRecoverOtpRequestOnResume({
        startedAt,
        now: startedAt + OTP_REQUEST_RESUME_MS,
        visibilityState: 'visible',
      }),
    ).toBe(true)
    expect(
      shouldRecoverOtpRequestOnResume({
        startedAt: null,
        now: startedAt + 5_000,
        visibilityState: 'visible',
      }),
    ).toBe(false)
  })

  it('aborts a hung OTP request when the 10 second timeout fires', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          const error = new Error('The operation was aborted.')
          error.name = 'AbortError'
          reject(error)
        })
      })
    })
    vi.stubGlobal('fetch', fetchMock)

    const pending = fetchWithTimeout('/api/auth/otp/request', { method: 'POST' }, OTP_REQUEST_TIMEOUT_MS)
    const assertion = expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    await vi.advanceTimersByTimeAsync(OTP_REQUEST_TIMEOUT_MS)
    await assertion
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(OTP_REQUEST_TIMEOUT_MS).toBe(10_000)
  })

  it('returns a completed OTP response before the timeout and honors an upstream abort', async () => {
    const okResponse = new Response(JSON.stringify({ ok: true }), { status: 200 })
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => okResponse),
    )
    await expect(fetchWithTimeout('/api/auth/otp/request', { method: 'POST' })).resolves.toBe(okResponse)

    const upstream = new AbortController()
    vi.stubGlobal(
      'fetch',
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const error = new Error('The operation was aborted.')
            error.name = 'AbortError'
            reject(error)
          })
        })
      }),
    )
    const pending = fetchWithTimeout('/api/auth/otp/request', { method: 'POST', signal: upstream.signal })
    upstream.abort()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('LoginForm pending recovery wiring', () => {
  it('times out OTP requests and always clears pending state', () => {
    expect(LOGIN_FORM).toContain('fetchWithTimeout')
    expect(LOGIN_FORM).toContain('OTP_REQUEST_TIMEOUT_MS')
    expect(LOGIN_FORM).toContain('/api/auth/otp/request')
    expect(LOGIN_FORM).toContain('try {')
    expect(LOGIN_FORM).toContain('} finally {')
    expect(LOGIN_FORM).toContain('setPending(false)')
    expect(LOGIN_OTP_CLIENT).toContain('new AbortController()')
    expect(LOGIN_OTP_CLIENT).toContain('controller.abort()')
  })

  it('advances after transport failure or a visible resume and keeps HTTP errors', () => {
    expect(LOGIN_FORM).toContain("result.type === 'transport'")
    expect(LOGIN_FORM).toContain('recoverOtpFlight')
    expect(LOGIN_FORM).toContain('otpRequestErrorMessage')
    expect(LOGIN_FORM).toContain("document.addEventListener('visibilitychange'")
    expect(LOGIN_FORM).toContain("window.addEventListener('pageshow'")
    expect(LOGIN_FORM).toContain("window.addEventListener('focus'")
    expect(LOGIN_FORM).toContain('shouldRecoverOtpRequestOnResume')
    expect(LOGIN_OTP_CLIENT).toContain('If this number is on file, we sent a sign-in code.')
    expect(LOGIN_FORM).not.toContain('\u2014')
    expect(LOGIN_OTP_CLIENT).not.toContain('\u2014')
  })

  it('keeps backup password sign-in on the existing login endpoint', () => {
    expect(LOGIN_FORM).toContain("fetch('/api/auth/login'")
    expect(LOGIN_FORM).toContain('Backup password sign-in')
    expect(LOGIN_FORM).toContain('/api/auth/otp/verify')
  })
})
