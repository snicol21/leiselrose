import { captureOutbound } from './outbound-capture'
import { assertNoProductionTestMode, isEmailDryRun } from './test-mode'

const RESEND_ENDPOINT = 'https://api.resend.com/emails'

export const EMAIL_UNAVAILABLE_ERROR =
  'Email sign-in is not available right now. Use your phone number, or ask the studio for help.'

export function isEmailConfigured(): boolean {
  return isEmailDryRun() || Boolean(process.env.RESEND_API_KEY?.trim())
}

export function emailFromAddress(): string {
  return process.env.EMAIL_FROM?.trim() || 'Leisel Rose <login@leiselrose.com>'
}

export function normalizeEmail(value?: string | null): string | null {
  const email = String(value || '')
    .trim()
    .toLowerCase()
  if (!email || !email.includes('@') || email.startsWith('@') || email.endsWith('@')) return null
  return email
}

export function loginCodeEmailText(code: string): string {
  return `Your Leisel Rose sign-in code is ${code}. It expires in 10 minutes.\n\nIf you did not request this, you can ignore this email.`
}

export function loginCodeEmailHtml(code: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0B0A0C;color:#FFFFFF;font-family:Georgia,serif;">
    <div style="max-width:420px;margin:0 auto;padding:28px 24px;border:1px solid rgba(244,178,161,0.28);border-radius:18px;background:#141418;">
      <p style="margin:0 0 8px;color:#F4B2A1;letter-spacing:0.16em;text-transform:uppercase;font-size:12px;font-family:Arial,sans-serif;">Leisel Rose</p>
      <h1 style="margin:0 0 12px;font-size:28px;font-weight:500;">Your sign-in code</h1>
      <p style="margin:0 0 18px;color:rgba(255,255,255,0.72);font-family:Arial,sans-serif;line-height:1.5;">Enter this 6-digit code to open your invite-only studio account. It expires in 10 minutes.</p>
      <p style="margin:0;font-size:32px;letter-spacing:0.28em;color:#F4B2A1;font-family:Arial,sans-serif;">${code}</p>
    </div>
  </body>
</html>`
}

function welcomeEmailHtml(body: string): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#0B0A0C;color:#FFFFFF;font-family:Georgia,serif;">
    <div style="max-width:420px;margin:0 auto;padding:28px 24px;border:1px solid rgba(244,178,161,0.28);border-radius:18px;background:#141418;">
      <p style="margin:0 0 8px;color:#F4B2A1;letter-spacing:0.16em;text-transform:uppercase;font-size:12px;font-family:Arial,sans-serif;">Leisel Rose</p>
      <h1 style="margin:0 0 12px;font-size:28px;font-weight:500;">Welcome</h1>
      <p style="margin:0;color:rgba(255,255,255,0.72);font-family:Arial,sans-serif;line-height:1.5;">${body}</p>
    </div>
  </body>
</html>`
}

async function sendResendEmail(opts: {
  to: string
  subject: string
  html: string
  text: string
  missingKeyError: string
  missingKeyLog?: string
  rejectLog: string
  failLog: string
  failError: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  assertNoProductionTestMode('email send')

  if (isEmailDryRun()) {
    captureOutbound({
      channel: 'email',
      to: opts.to,
      kind: opts.subject.toLowerCase().includes('sign-in') ? 'login' : 'welcome',
      body: opts.text,
      subject: opts.subject,
    })
    console.info('[email:dry-run]', { to: opts.to, subject: opts.subject })
    return { ok: true }
  }

  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    if (opts.missingKeyLog) console.warn(opts.missingKeyLog)
    return { ok: false, error: opts.missingKeyError }
  }

  try {
    const response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFromAddress(),
        to: [opts.to],
        subject: opts.subject,
        html: opts.html,
        text: opts.text,
      }),
    })
    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      console.warn(opts.rejectLog, response.status, detail)
      return { ok: false, error: opts.failError }
    }
    return { ok: true }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown email error.'
    console.warn(opts.failLog, message)
    return { ok: false, error: opts.failError }
  }
}

export async function sendWelcomeEmail(opts: {
  to: string
  body: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return sendResendEmail({
    to: opts.to,
    subject: 'Welcome to Leisel Rose',
    html: welcomeEmailHtml(opts.body),
    text: opts.body,
    missingKeyError: 'Email sending needs RESEND_API_KEY.',
    rejectLog: '[email] Resend rejected the welcome email.',
    failLog: '[email] Could not send the welcome email.',
    failError: 'Could not send the welcome email. Copy the message instead.',
  })
}

export async function sendLoginCodeEmail(opts: {
  to: string
  code: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  return sendResendEmail({
    to: opts.to,
    subject: 'Your Leisel Rose sign-in code',
    html: loginCodeEmailHtml(opts.code),
    text: loginCodeEmailText(opts.code),
    missingKeyError: EMAIL_UNAVAILABLE_ERROR,
    missingKeyLog:
      '[email] RESEND_API_KEY is not set. Email sign-in codes cannot be sent. SMS login is unchanged.',
    rejectLog: '[email] Resend rejected the sign-in email.',
    failLog: '[email] Could not send the sign-in email.',
    failError: 'Could not send the sign-in email. Try again in a moment.',
  })
}
