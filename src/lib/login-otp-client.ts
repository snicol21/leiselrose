export const OTP_REQUEST_TIMEOUT_MS = 10_000
export const OTP_REQUEST_RESUME_MS = 2_000

export type LoginOtpChannel = 'phone' | 'email'

export function otpSentNotice(channel: LoginOtpChannel, resend = false): string {
  if (channel === 'email') {
    return resend
      ? 'If this email is on file, we sent a new sign-in code.'
      : 'If this email is on file, we sent a sign-in code.'
  }
  return resend
    ? 'If this number is on file, we sent a new sign-in code.'
    : 'If this number is on file, we sent a sign-in code.'
}

export function otpRequestErrorMessage(data: { error?: string; message?: string } | null | undefined): string {
  return data?.error || data?.message || 'Could not send a sign-in code.'
}

export function isTransportFailure(error: unknown): boolean {
  if (error == null) return true
  if (typeof error !== 'object') return true
  const name = 'name' in error ? String(error.name || '') : ''
  if (name === 'AbortError' || name === 'TimeoutError') return true
  if (error instanceof TypeError) return true
  const message = error instanceof Error ? error.message : String(error)
  return /abort|failed to fetch|load failed|networkerror|network request failed/i.test(message)
}

export function shouldRecoverOtpRequestOnResume(input: {
  startedAt: number | null | undefined
  now: number
  visibilityState: string
  minElapsedMs?: number
}): boolean {
  if (input.startedAt == null) return false
  if (input.visibilityState !== 'visible') return false
  return input.now - input.startedAt >= (input.minElapsedMs ?? OTP_REQUEST_RESUME_MS)
}

export async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs: number = OTP_REQUEST_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), timeoutMs)
  const upstream = init.signal
  const onUpstreamAbort = () => controller.abort()

  if (upstream) {
    if (upstream.aborted) controller.abort()
    else upstream.addEventListener('abort', onUpstreamAbort, { once: true })
  }

  try {
    return await fetch(input, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timeout)
    upstream?.removeEventListener('abort', onUpstreamAbort)
  }
}
